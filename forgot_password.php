<?php
include 'db_config.php';
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require 'PHPMailer/src/PHPMailer.php';
require 'PHPMailer/src/SMTP.php';
require 'PHPMailer/src/Exception.php';
require 'mail_config.php';

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $email = trim($_POST['forgot_email']);

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        echo "Invalid email format.";
        exit;
    }

    $stmt = $conn->prepare("SELECT * FROM users WHERE email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows == 1) {
        $user = $result->fetch_assoc();
        $user_id = $user['id'];

        // Generate a single-use token: only the raw token is emailed,
        // only its hash is persisted, and it expires after 30 minutes.
        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $expiresAt = date('Y-m-d H:i:s', time() + 1800);

        $insertStmt = $conn->prepare("INSERT INTO password_resets (user_id, email, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, NOW())");
        $insertStmt->bind_param("isss", $user_id, $email, $tokenHash, $expiresAt);
        if (!$insertStmt->execute()) {
            $insertStmt->close();
            $stmt->close();
            $conn->close();
            echo "Something went wrong. Please try again later.";
            exit;
        }
        $insertStmt->close();

        $resetLink = "http://localhost/reset_password.php?email=" . urlencode($email) . "&token=" . urlencode($token);

        $mail = new PHPMailer(true);

        try {
            $mail->isSMTP();
            $mail->Host = MAIL_SMTP_HOST;
            $mail->SMTPAuth = true;
            $mail->Username = MAIL_SMTP_USERNAME;
            $mail->Password = MAIL_SMTP_PASSWORD;
            $mail->SMTPSecure = MAIL_SMTP_SECURE;
            $mail->Port = MAIL_SMTP_PORT;

            $mail->setFrom(MAIL_FROM_ADDRESS, MAIL_FROM_NAME);
            $mail->addAddress($email);
            $mail->Subject = 'Reset Your Password';
            $mail->Body    = "Click this link to reset your password: $resetLink";

            $mail->send();
            echo "Reset link sent to your email.";
        } catch (Exception $e) {
            echo "Mail error: {$mail->ErrorInfo}";
        }
    } else {
        echo "Email not found.";
    }

    $stmt->close();
    $conn->close();
}
