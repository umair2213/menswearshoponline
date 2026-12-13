<?php
// db_config.sample.php
//
// Template for db_config.php (which is gitignored and must never be
// committed). Copy this file to db_config.php and fill in real credentials
// for your local/production environment:
//
//   cp db_config.sample.php db_config.php
//
// Use a dedicated, least-privilege DB user (e.g. "ecommerce_app") scoped to
// just the `ecommerce` database — never the MySQL root account.

$servername = "localhost";
$username = "ecommerce_app"; // a dedicated least-privilege MySQL user
$password = "CHANGE_ME";     // that user's real password - never commit this
$dbname = "ecommerce";

$conn = new mysqli($servername, $username, $password, $dbname);
if ($conn->connect_error) {
    error_log("Database connection failed: " . $conn->connect_error);
    die("Something went wrong. Please try again later.");
}
?>
