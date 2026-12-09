<?php

declare(strict_types=1);

use Illuminate\Database\Capsule\Manager as Capsule;

/**
 * Bootstrap: carica env, avvia Eloquent, ritorna l'istanza Capsule.
 */

require_once __DIR__ . '/../vendor/autoload.php';

$root = dirname(__DIR__);

// Load .env
$dotenv = Dotenv\Dotenv::createImmutable($root);
$dotenv->safeLoad();

$dbDriver = $_ENV['DB_CONNECTION'] ?? 'mysql';

$capsule = new Capsule;

if ($dbDriver === 'sqlite') {
    // SQLite (legacy)
    $dbPath = $_ENV['DB_DATABASE'] ?? 'data/kb.db';
    if (!str_starts_with($dbPath, '/')) {
        $dbPath = $root . '/' . $dbPath;
    }
    $dbDir = dirname($dbPath);
    if (!is_dir($dbDir)) {
        mkdir($dbDir, 0775, true);
    }
    if (!file_exists($dbPath)) {
        touch($dbPath);
    }
    $capsule->addConnection([
        'driver'   => 'sqlite',
        'database' => $dbPath,
        'prefix'   => '',
        'foreign_key_constraints' => true,
    ]);
} else {
    // MySQL — connessione principale
    $capsule->addConnection([
        'driver'    => 'mysql',
        'host'      => $_ENV['DB_HOST'] ?? '127.0.0.1',
        'port'      => (int)($_ENV['DB_PORT'] ?? 3306),
        'database'  => $_ENV['DB_DATABASE'] ?? 'pt_app',
        'username'  => $_ENV['DB_USERNAME'] ?? 'root',
        'password'  => $_ENV['DB_PASSWORD'] ?? '',
        'charset'   => 'utf8mb4',
        'collation' => 'utf8mb4_unicode_ci',
        'prefix'    => '',
        'strict'    => true,
        'engine'    => null,
    ]);
}

$capsule->setAsGlobal();
$capsule->bootEloquent();

// SQLite-specific pragma
if ($dbDriver === 'sqlite') {
    $capsule->getConnection()->statement('PRAGMA foreign_keys = ON');
}

return $capsule;

