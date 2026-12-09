#!/usr/bin/env php
<?php

/**
 * CLI: Import schema + seed into MySQL DB
 * Usage: php scripts/migrate-mysql.php
 */

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

$root = dirname(__DIR__);
$dotenv = Dotenv\Dotenv::createImmutable($root);
$dotenv->safeLoad();

$host = $_ENV['DB_HOST'] ?? '127.0.0.1';
$port = (int)($_ENV['DB_PORT'] ?? 3306);
$database = $_ENV['DB_DATABASE'] ?? 'pt_app';
$username = $_ENV['DB_USERNAME'] ?? 'root';
$password = $_ENV['DB_PASSWORD'] ?? '';

echo "🔧 Connecting to MySQL: {$username}@{$host}:{$port}/{$database}\n";

try {
    $pdo = new PDO(
        "mysql:host={$host};port={$port};charset=utf8mb4",
        $username,
        $password,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    // Create DB if not exists
    echo "📦 Creating database '{$database}' if not exists...\n";
    $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$database}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `{$database}`");

    // Run schema
    echo "🏗️  Running schema.sql...\n";
    $schema = file_get_contents($root . '/data/schema.sql');
    $pdo->exec($schema);

    // Run seed
    echo "🌱 Running seed.sql...\n";
    $seed = file_get_contents($root . '/data/seed.sql');
    $pdo->exec($seed);

    echo "✅ Migration complete!\n";
    echo "👤 Create the first admin with: php bin/install.php --admin-email=you@example.com\n";

} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
    exit(1);
}
