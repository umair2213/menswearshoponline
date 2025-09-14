<?php
$email = $_GET['email'] ?? '';
$token = $_GET['token'] ?? '';
?>

<form method="POST" action="update_password.php">
  <input type="hidden" name="email" value="<?= htmlspecialchars($email) ?>">
  <input type="password" name="password" placeholder="New Password" required>
  <input type="password" name="confirm_password" placeholder="Confirm Password" required>
  <button type="submit">Update Password</button>
</form>
