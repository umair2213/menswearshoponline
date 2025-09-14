<?php
include 'db_config.php';
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require 'PHPMailer/PHPMailer.php';
require 'PHPMailer/SMTP.php';
require 'PHPMailer/Exception.php';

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
        $token = bin2hex(random_bytes(50));
        $resetLink = "http://localhost/reset_password.php?email=$email&token=$token";

        // You should save this token in DB or session - for simplicity we skip that here

        $mail = new PHPMailer(true);

        try {
            $mail->isSMTP();
            $mail->Host = 'smtp.gmail.com';  // Use your SMTP
            $mail->SMTPAuth = true;
            $mail->Username = 'yourgmail@gmail.com'; // replace
            $mail->Password = 'your_gmail_app_password'; // replace
            $mail->SMTPSecure = 'tls';
            $mail->Port = 587;

            $mail->setFrom('yourgmail@gmail.com', 'Your Website');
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
