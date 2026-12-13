-- =============================================================================
-- schema.sql
-- Database schema for the "menswearshoponline" e-commerce site.
--
-- This project had NO .sql file at all even though db_config.php connects to
-- a database named `ecommerce`, and login.php / signup.php / forgot_password.php
-- / update_password.php all assume a `users` table already exists. This file
-- is the missing foundation every other DB-dependent feature (signup, login,
-- password reset, checkout/orders, inventory) depends on.
--
-- Engine : InnoDB for every table (needed for foreign keys + transactions,
--          the checkout flow in place_order.php wraps order + order_items +
--          stock decrements in a single transaction).
-- MySQL  : 5.7+ (or MariaDB 10.2+). utf8mb4 is used throughout.
--
-- One-command import:
--   mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ecommerce CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
--   mysql -u root -p ecommerce < schema.sql
--
-- (If you already created the `ecommerce` database, just run the second line.)
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------------------------------
-- users
-- Referenced by: login.php, signup.php, forgot_password.php, update_password.php
--
-- NOTE: the password column is named `password`, not `password_hash`, because
-- the existing PHP code (login.php's password_verify($password, $user['password']),
-- signup.php's INSERT INTO users (email, username, password) ..., and
-- update_password.php's UPDATE users SET password = ...) already reads/writes
-- a column called `password`. It always stores the output of PHP's
-- password_hash() (bcrypt) -- never a plaintext password.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    username      VARCHAR(50)  NOT NULL,
    email         VARCHAR(191) NOT NULL,
    password      VARCHAR(255) NOT NULL COMMENT 'bcrypt hash from password_hash(), never plaintext',
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_username (username),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- products
-- Seeded below from the catalogue currently hardcoded in productscript.js.
-- stock_qty backs the inventory enforcement done in place_order.php.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name          VARCHAR(150) NOT NULL,
    description   TEXT NULL,
    price         DECIMAL(10,2) NOT NULL,
    category      VARCHAR(50)  NOT NULL,
    image_path    VARCHAR(255) NOT NULL,
    stock_qty     INT UNSIGNED NOT NULL DEFAULT 0,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_products_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- orders
-- Written by place_order.php. user_id is nullable to allow guest checkout.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id       INT UNSIGNED NULL COMMENT 'NULL for guest checkout',
    full_name     VARCHAR(150) NOT NULL,
    address       VARCHAR(255) NOT NULL,
    phone         VARCHAR(30)  NOT NULL,
    total         DECIMAL(10,2) NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'pending',
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_orders_user_id (user_id),
    CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- order_items
-- One row per cart line item. name_snapshot/price_snapshot freeze what the
-- customer actually saw/paid at purchase time, independent of later catalogue
-- edits.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
    id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id        INT UNSIGNED NOT NULL,
    product_id      INT UNSIGNED NULL,
    name_snapshot   VARCHAR(150) NOT NULL,
    price_snapshot  DECIMAL(10,2) NOT NULL,
    quantity        INT UNSIGNED NOT NULL DEFAULT 1,
    size            VARCHAR(20) NULL,
    PRIMARY KEY (id),
    KEY idx_order_items_order_id (order_id),
    KEY idx_order_items_product_id (product_id),
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- password_resets
-- Needed for a real single-use, time-limited password reset flow (see plan
-- item SEC-1, owned by the security sub-agent). Only a hash of the token is
-- stored, never the raw token mailed to the user, so a DB leak alone can't
-- be used to take over an account.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS password_resets (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id       INT UNSIGNED NOT NULL,
    email         VARCHAR(191) NOT NULL,
    token_hash    VARCHAR(255) NOT NULL COMMENT 'hash() of the raw token emailed to the user, never the raw token itself',
    expires_at    DATETIME NOT NULL,
    used          TINYINT(1) NOT NULL DEFAULT 0,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_password_resets_email (email),
    KEY idx_password_resets_token_hash (token_hash),
    CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- login_attempts
-- Backs the brute-force lockout in login.php (see plan item SEC-2). One row
-- per (identifier, ip_address) pair; failed_count/locked_until are reset to
-- 0/NULL on a successful login. identifier is whatever the client typed into
-- the username-or-email field, so lockout tracking works even before we know
-- if it matches a real account (prevents username enumeration via timing).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS login_attempts (
    id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
    identifier     VARCHAR(191) NOT NULL COMMENT 'username or email as submitted',
    ip_address     VARCHAR(45)  NOT NULL,
    failed_count   INT UNSIGNED NOT NULL DEFAULT 0,
    last_attempt_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    locked_until   DATETIME NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_login_attempts_identifier_ip (identifier, ip_address)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- Seed data: catalogue currently hardcoded in productscript.js, with ids
-- matching the frontend's `products` array 1-to-1 so product_id in orders
-- can be matched up to the JS catalogue later. stock_qty values are starting
-- placeholders -- adjust to real inventory counts whenever they're known.
-- These same stock_qty numbers are mirrored in productscript.js's product
-- objects so the UI and the DB agree on what's in stock.
-- -----------------------------------------------------------------------------
INSERT INTO products (id, name, description, price, category, image_path, stock_qty) VALUES
(1,  'Formal White Shirt',   'Formal white shirt for office and events.',  1200.00, 'shirts',      'products/shirts/s1.jpg',       25),
(2,  'Black Casual Shirt',   'Black casual shirt, perfect for outings.',   1000.00, 'shirts',      'products/shirts/s2.jpg',       30),
(3,  'Printed Shirt',        'Stylish printed shirt with soft fabric.',     950.00, 'shirts',      'products/shirts/s3.jpg',       20),
(4,  'Blue Denim Jeans',     'Comfortable blue denim jeans.',              1500.00, 'pants',       'products/pants/p1.jpg',        15),
(5,  'Slim Fit Trousers',    'Slim fit trousers, formal and casual.',      1400.00, 'pants',       'products/pants/p2.jpg',        18),
(6,  'Cotton Pants',         'Soft cotton pants for everyday wear.',       1250.00, 'pants',       'products/pants/p3.jpg',        22),
(7,  'Formal Suit Grey',     'Elegant grey formal suit.',                  4200.00, 'suits',       'products/suits/st1.jpg',        8),
(8,  'Classic Black Suit',   'Classic black suit for special occasions.',  4800.00, 'suits',       'products/suits/st2.jpg',        6),
(9,  'Navy Blue Suit',       'Navy blue suit with a modern cut.',          4500.00, 'suits',       'products/suits/st3.jpg',       10),
(10, 'Leather Belt',         'Genuine leather belt.',                       700.00, 'accessories', 'products/accessories/a1.jpg',  50),
(11, "Men's Watch",          "Elegant men's wristwatch.",                  2000.00, 'accessories', 'products/accessories/a2.jpg',  12),
(12, 'Stylish Cap',          'Casual stylish cap.',                         500.00, 'accessories', 'products/accessories/a3.jpg',  40)
ON DUPLICATE KEY UPDATE
    name = VALUES(name),
    description = VALUES(description),
    price = VALUES(price),
    category = VALUES(category),
    image_path = VALUES(image_path);
