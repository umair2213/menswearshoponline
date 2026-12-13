<?php
session_start();
header('Content-Type: text/plain');
include 'db_config.php';

// --- Brute-force protection settings (SEC-2) ---------------------------------
const MAX_FAILED_ATTEMPTS = 5;      // allow 5 failures, the 6th is blocked
const LOCKOUT_SECONDS     = 15 * 60; // 15 minute cooldown once locked out

function client_ip() {
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $identifier = trim($_POST['username'] ?? ''); // username or email
    $password = $_POST['password'] ?? '';
    $ip = client_ip();

    if (empty($identifier) || empty($password)) {
        echo "Kindly fill both fields.";
        exit;
    }

    // --- Check / create the throttle row for this (identifier, ip) pair -----
    $attemptStmt = $conn->prepare(
        "SELECT id, failed_count, locked_until FROM login_attempts WHERE identifier = ? AND ip_address = ?"
    );
    $attemptStmt->bind_param("ss", $identifier, $ip);
    $attemptStmt->execute();
    $attemptRow = $attemptStmt->get_result()->fetch_assoc();
    $attemptStmt->close();

    if ($attemptRow && $attemptRow['locked_until'] !== null) {
        $lockedUntil = strtotime($attemptRow['locked_until']);
        if ($lockedUntil !== false && $lockedUntil > time()) {
            http_response_code(429);
            $waitMinutes = max(1, (int)ceil(($lockedUntil - time()) / 60));
            echo "Too many failed attempts. Please try again in {$waitMinutes} minute(s).";
            $conn->close();
            exit;
        }
    }

    // A small escalating delay even below the lockout threshold slows down
    // rapid automated guessing without fully locking out a real user yet.
    if ($attemptRow && $attemptRow['failed_count'] > 0) {
        usleep(min($attemptRow['failed_count'], 4) * 300000); // up to ~1.2s
    }

    // Query by username or email
    $query = "SELECT * FROM users WHERE username = ? OR email = ?";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("ss", $identifier, $identifier);
    $stmt->execute();
    $result = $stmt->get_result();

    $loginOk = false;
    if ($result->num_rows === 1) {
        $user = $result->fetch_assoc();
        if (password_verify($password, $user['password'])) {
            $loginOk = true;
        }
    }
    $stmt->close();

    if ($loginOk) {
        // Reset the throttle counter on success.
        $resetStmt = $conn->prepare(
            "INSERT INTO login_attempts (identifier, ip_address, failed_count, locked_until, last_attempt_at)
             VALUES (?, ?, 0, NULL, NOW())
             ON DUPLICATE KEY UPDATE failed_count = 0, locked_until = NULL, last_attempt_at = NOW()"
        );
        $resetStmt->bind_param("ss", $identifier, $ip);
        $resetStmt->execute();
        $resetStmt->close();

        // Start session
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['username'] = $user['username'];
        echo "Login successful";
    } else {
        // Record the failure and lock out once the threshold is crossed.
        $newCount = ($attemptRow ? (int)$attemptRow['failed_count'] : 0) + 1;
        $lockedUntilValue = null;
        if ($newCount >= MAX_FAILED_ATTEMPTS) {
            $lockedUntilValue = date('Y-m-d H:i:s', time() + LOCKOUT_SECONDS);
        }

        $failStmt = $conn->prepare(
            "INSERT INTO login_attempts (identifier, ip_address, failed_count, locked_until, last_attempt_at)
             VALUES (?, ?, ?, ?, NOW())
             ON DUPLICATE KEY UPDATE failed_count = ?, locked_until = ?, last_attempt_at = NOW()"
        );
        $failStmt->bind_param("ssisis", $identifier, $ip, $newCount, $lockedUntilValue, $newCount, $lockedUntilValue);
        $failStmt->execute();
        $failStmt->close();

        if ($lockedUntilValue !== null) {
            http_response_code(429);
            echo "Too many failed attempts. Please try again in 15 minute(s).";
        } else {
            echo "Invalid username or password.";
        }
    }

    $conn->close();
}
