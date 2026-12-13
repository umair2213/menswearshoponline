<?php
// place_order.php
//
// Persists a checkout submission (shipping details + cart items) to the
// `orders` / `order_items` tables (see schema.sql), enforcing real inventory
// limits against `products.stock_qty` along the way.
//
// Request : POST, JSON body:
//   {
//     "full_name": "...",
//     "address": "...",
//     "phone": "...",
//     "items": [
//       { "product_id": 1, "name": "...", "price": 1200, "qty": 2, "size": "M" },
//       ...
//     ]
//   }
//
// Response: JSON { "success": true, "order_id": 123 }
//        or JSON { "success": false, "message": "..." }
//
// Requires an authenticated session (uses $_SESSION['user_id'] set by
// login.php). Guest checkout is intentionally NOT allowed: every order is
// tied to a real, logged-in user.

session_start();
header('Content-Type: application/json');

/**
 * Send a JSON response and stop execution.
 */
function respond($success, $data = []) {
    global $conn;
    if (isset($conn) && $conn instanceof mysqli) {
        $conn->close();
    }
    echo json_encode(array_merge(['success' => $success], $data));
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    respond(false, ['message' => 'Method not allowed.']);
}

// Auth check FIRST, before any DB connection or write: guests are rejected
// outright and never reach the database.
if (!isset($_SESSION['user_id']) || !is_numeric($_SESSION['user_id'])) {
    http_response_code(401);
    respond(false, ['message' => 'Please log in to place an order.']);
}

$userId = (int)$_SESSION['user_id'];

include 'db_config.php';

$rawBody = file_get_contents('php://input');
$payload = json_decode($rawBody, true);

if (!is_array($payload)) {
    http_response_code(400);
    respond(false, ['message' => 'Invalid request body.']);
}

$fullName = isset($payload['full_name']) ? trim((string)$payload['full_name']) : '';
$address  = isset($payload['address']) ? trim((string)$payload['address']) : '';
$phone    = isset($payload['phone']) ? trim((string)$payload['phone']) : '';
$items    = (isset($payload['items']) && is_array($payload['items'])) ? $payload['items'] : [];

if ($fullName === '' || $address === '' || $phone === '') {
    http_response_code(400);
    respond(false, ['message' => 'Full name, address, and phone are required.']);
}

// SEC-5: reject obviously-malformed phone numbers before they ever reach the
// database (digits, spaces, dashes and a leading + only, 7-15 chars).
if (!preg_match('/^[0-9+\-\s]{7,15}$/', $phone)) {
    http_response_code(400);
    respond(false, ['message' => 'Please enter a valid phone number (7-15 digits, may include +, - or spaces).']);
}

if (count($items) === 0) {
    http_response_code(400);
    respond(false, ['message' => 'Your cart is empty.']);
}

// Normalize + validate every line item before touching the database.
$normalizedItems = [];
foreach ($items as $item) {
    $productId = (isset($item['product_id']) && is_numeric($item['product_id']))
        ? (int)$item['product_id']
        : null;
    $name  = isset($item['name']) ? trim((string)$item['name']) : '';
    $price = (isset($item['price']) && is_numeric($item['price'])) ? (float)$item['price'] : 0.0;
    $qty   = (isset($item['qty']) && is_numeric($item['qty'])) ? (int)$item['qty'] : 0;
    $size  = (isset($item['size']) && $item['size'] !== '') ? trim((string)$item['size']) : null;

    if ($name === '' || $qty <= 0) {
        http_response_code(400);
        respond(false, ['message' => 'Each cart item needs a name and a positive quantity.']);
    }

    $normalizedItems[] = [
        'product_id' => $productId,
        'name'       => $name,
        'price'      => $price,
        'qty'        => $qty,
        'size'       => $size,
    ];
}

$conn->begin_transaction();

try {
    $total = 0.0;
    $lineItemsToInsert = [];

    // Lock the matching product rows and validate/decrement stock_qty as we go.
    $stockStmt = $conn->prepare("SELECT price, stock_qty FROM products WHERE id = ? FOR UPDATE");
    if (!$stockStmt) {
        throw new Exception('Could not prepare stock lookup.');
    }

    foreach ($normalizedItems as $item) {
        $price = $item['price'];

        if ($item['product_id'] !== null) {
            $stockStmt->bind_param('i', $item['product_id']);
            $stockStmt->execute();
            $product = $stockStmt->get_result()->fetch_assoc();

            if (!$product) {
                throw new Exception('Product "' . $item['name'] . '" no longer exists.');
            }

            if ((int)$product['stock_qty'] < $item['qty']) {
                throw new Exception(
                    'Not enough stock for "' . $item['name'] . '" (only ' . (int)$product['stock_qty'] . ' left).'
                );
            }

            // Trust the DB price over whatever the client sent.
            $price = (float)$product['price'];

            $updateStmt = $conn->prepare(
                'UPDATE products SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?'
            );
            $updateStmt->bind_param('iii', $item['qty'], $item['product_id'], $item['qty']);
            $updateStmt->execute();
            $decremented = $updateStmt->affected_rows === 1;
            $updateStmt->close();

            if (!$decremented) {
                throw new Exception('Not enough stock for "' . $item['name'] . '".');
            }
        }

        $total += $price * $item['qty'];
        $lineItemsToInsert[] = [
            'product_id' => $item['product_id'],
            'name'       => $item['name'],
            'price'      => $price,
            'qty'        => $item['qty'],
            'size'       => $item['size'],
        ];
    }
    $stockStmt->close();

    $orderStmt = $conn->prepare(
        "INSERT INTO orders (user_id, full_name, address, phone, total, status) VALUES (?, ?, ?, ?, ?, 'pending')"
    );
    if (!$orderStmt) {
        throw new Exception('Could not prepare order insert.');
    }
    $orderStmt->bind_param('isssd', $userId, $fullName, $address, $phone, $total);
    if (!$orderStmt->execute()) {
        throw new Exception('Could not save the order.');
    }
    $orderId = $conn->insert_id;
    $orderStmt->close();

    $itemStmt = $conn->prepare(
        'INSERT INTO order_items (order_id, product_id, name_snapshot, price_snapshot, quantity, size) VALUES (?, ?, ?, ?, ?, ?)'
    );
    if (!$itemStmt) {
        throw new Exception('Could not prepare order item insert.');
    }
    foreach ($lineItemsToInsert as $li) {
        $itemStmt->bind_param(
            'iisdis',
            $orderId,
            $li['product_id'],
            $li['name'],
            $li['price'],
            $li['qty'],
            $li['size']
        );
        if (!$itemStmt->execute()) {
            throw new Exception('Could not save one of the order items.');
        }
    }
    $itemStmt->close();

    $conn->commit();
    respond(true, ['order_id' => $orderId]);
} catch (Exception $e) {
    $conn->rollback();
    http_response_code(400);
    respond(false, ['message' => $e->getMessage()]);
}
