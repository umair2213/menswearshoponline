<?php
include 'db_config.php';

$email = $_GET['email'] ?? '';
$token = $_GET['token'] ?? '';

$valid = false;

if ($email !== '' && $token !== '') {
    $tokenHash = hash('sha256', $token);

    $stmt = $conn->prepare(
        "SELECT pr.id FROM password_resets pr
         INNER JOIN users u ON u.id = pr.user_id
         WHERE u.email = ? AND pr.token_hash = ? AND pr.used = 0 AND pr.expires_at > NOW()
         LIMIT 1"
    );
    $stmt->bind_param("ss", $email, $tokenHash);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 1) {
        $valid = true;
    }
    $stmt->close();
}

$conn->close();

if (!$valid) {
    echo "This password reset link is invalid or has expired. Please request a new one.";
    exit;
}
?>

<form method="POST" action="update_password.php">
  <input type="hidden" name="email" value="<?= htmlspecialchars($email) ?>">
  <input type="hidden" name="token" value="<?= htmlspecialchars($token) ?>">
  <input type="password" name="password" placeholder="New Password" required>
  <input type="password" name="confirm_password" placeholder="Confirm Password" required>
  <button type="submit">Update Password</button>
</form>
