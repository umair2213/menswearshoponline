<?php
include 'db_config.php';

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $email = trim($_POST['email'] ?? '');
    $token = $_POST['token'] ?? '';
    $pass = $_POST['password'] ?? '';
    $confirm = $_POST['confirm_password'] ?? '';

    if ($email === '' || $token === '') {
        echo "Invalid or expired password reset request.";
        exit;
    }

    if ($pass !== $confirm) {
        echo "Passwords do not match.";
        exit;
    }

    // Re-validate the token server-side: must match a non-expired,
    // not-yet-used reset request for this email before any update happens.
    $tokenHash = hash('sha256', $token);

    $stmt = $conn->prepare(
        "SELECT pr.id, pr.user_id FROM password_resets pr
         INNER JOIN users u ON u.id = pr.user_id
         WHERE u.email = ? AND pr.token_hash = ? AND pr.used = 0 AND pr.expires_at > NOW()
         LIMIT 1"
    );
    $stmt->bind_param("ss", $email, $tokenHash);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows !== 1) {
        $stmt->close();
        $conn->close();
        echo "Invalid or expired password reset request.";
        exit;
    }

    $resetRow = $result->fetch_assoc();
    $resetId = $resetRow['id'];
    $userId = $resetRow['user_id'];
    $stmt->close();

    $hashed = password_hash($pass, PASSWORD_DEFAULT);

    $updateStmt = $conn->prepare("UPDATE users SET password = ? WHERE id = ?");
    $updateStmt->bind_param("si", $hashed, $userId);

    if ($updateStmt->execute()) {
        $updateStmt->close();

        $markUsedStmt = $conn->prepare("UPDATE password_resets SET used = 1 WHERE id = ?");
        $markUsedStmt->bind_param("i", $resetId);
        $markUsedStmt->execute();
        $markUsedStmt->close();

        echo "Password updated successfully.";
    } else {
        error_log("Password update failed: " . $updateStmt->error);
        $updateStmt->close();
        echo "Something went wrong. Please try again later.";
    }

    $conn->close();
}
