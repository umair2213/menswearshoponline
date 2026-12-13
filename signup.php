<?php
include 'db_config.php';

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $email = trim($_POST['email'] ?? '');
    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';
    $confirm_password = $_POST['confirm_password'] ?? '';

    // Basic validation
    if (empty($email) || empty($username) || empty($password) || empty($confirm_password)) {
        echo "Please fill in all fields.";
        exit;
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        echo "Invalid email format.";
        exit;
    }

    // SEC-4: enforce length limits that match the `users` table columns
    // (username VARCHAR(50), email VARCHAR(191)) *before* ever touching the
    // DB, so a huge input gets a clean error instead of an uncaught
    // mysqli_sql_exception / HTTP 500.
    if (strlen($username) > 50) {
        echo "Username must be 50 characters or fewer.";
        exit;
    }

    if (strlen($email) > 191) {
        echo "Email must be 191 characters or fewer.";
        exit;
    }

    // SEC-1: restrict username to a safe charset so it can never be used to
    // inject HTML/JS when later rendered client-side (defense in depth,
    // alongside the client-side escaping fix in script.js).
    if (!preg_match('/^[A-Za-z0-9_.\- ]{3,50}$/', $username)) {
        echo "Username contains invalid characters. Use 3-50 letters, numbers, spaces, underscores, dots or hyphens only.";
        exit;
    }

    // SEC-3: require a minimum-strength password (>=8 chars, at least one
    // letter and one digit) both here and client-side in index.html.
    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        echo "Password must be at least 8 characters and include a letter and a number.";
        exit;
    }

    if ($password !== $confirm_password) {
        echo "Passwords do not match.";
        exit;
    }

    try {
        // Uniqueness check
        $checkQuery = "SELECT * FROM users WHERE username = ? OR email = ?";
        $stmt = $conn->prepare($checkQuery);
        $stmt->bind_param("ss", $username, $email);
        $stmt->execute();
        $result = $stmt->get_result();

        if ($result->num_rows > 0) {
            echo "Username or Email already exists.";
            $stmt->close();
            $conn->close();
            exit;
        }
        $stmt->close();

        $hashed_password = password_hash($password, PASSWORD_DEFAULT);

        $insertQuery = "INSERT INTO users (email, username, password) VALUES (?, ?, ?)";
        $stmt = $conn->prepare($insertQuery);
        $stmt->bind_param("sss", $email, $username, $hashed_password);

        if ($stmt->execute()) {
            echo "Signup successful! You can now log in.";
        } else {
            echo "Something went wrong. Please try again later.";
        }

        $stmt->close();
    } catch (\Throwable $e) {
        // Second layer of defense: any unexpected DB error (e.g. a
        // mysqli_sql_exception from a value that slipped past the checks
        // above) must still produce a clean response instead of a raw 500.
        error_log("Signup error: " . $e->getMessage());
        http_response_code(400);
        echo "Something went wrong. Please try again later.";
    }

    $conn->close();
}
