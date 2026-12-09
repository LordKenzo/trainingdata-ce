#!/usr/bin/env php
<?php

/**
 * Installazione di TrainingData.
 *
 *   php bin/install.php                         crea database, tabelle e cataloghi
 *   php bin/install.php --admin-email=me@example.com --admin-name="Mario Rossi"
 *                                               ...e crea il primo amministratore
 *
 * La password dell'admin si inserisce da terminale (o con --admin-password=, utile
 * negli script; al primo accesso l'app chiede comunque di cambiarla).
 * Rilanciabile: le tabelle esistenti non vengono toccate e l'admin viene creato
 * solo se l'email non esiste già.
 */

declare(strict_types=1);

require __DIR__ . '/../vendor/autoload.php';

$root = dirname(__DIR__);
Dotenv\Dotenv::createImmutable($root)->safeLoad();

$opts = getopt('', ['admin-email:', 'admin-name:', 'admin-password:']);

$host     = $_ENV['DB_HOST'] ?? '127.0.0.1';
$port     = (int) ($_ENV['DB_PORT'] ?? 3306);
$database = $_ENV['DB_DATABASE'] ?? 'trainingdata';
$username = $_ENV['DB_USERNAME'] ?? 'root';
$password = $_ENV['DB_PASSWORD'] ?? '';

foreach (['JWT_SECRET', 'ENCRYPTION_KEY'] as $key) {
    if (empty($_ENV[$key]) || str_starts_with((string) $_ENV[$key], 'change-me')) {
        fwrite(STDERR, "✗ {$key} mancante in backend/.env — generala con: openssl rand -base64 32\n");
        exit(1);
    }
}

/** Esegue un file SQL statement per statement (niente DELIMITER nei nostri file). */
function runSqlFile(PDO $pdo, string $file): void
{
    $sql = file_get_contents($file);
    $sql = preg_replace('/^\s*--.*$/m', '', $sql);
    foreach (array_filter(array_map('trim', explode(";\n", $sql))) as $stmt) {
        $pdo->exec($stmt);
    }
}

function connect(string $host, int $port, string $user, string $pass, string $db): PDO
{
    $pdo = new PDO("mysql:host={$host};port={$port};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
    // Su hosting condiviso il database va creato dal pannello: se esiste già, nessun problema.
    try {
        $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    } catch (PDOException) {
        // utente senza permesso CREATE DATABASE: si prova a usare quello esistente
    }
    $pdo->exec("USE `{$db}`");
    return $pdo;
}

try {
    echo "→ Database {$database} su {$host}:{$port}\n";
    $pdo = connect($host, $port, $username, $password, $database);
    runSqlFile($pdo, "{$root}/data/schema.sql");
    runSqlFile($pdo, "{$root}/data/seed.sql");
    echo "✓ Tabelle e cataloghi pronti\n";

    $email = isset($opts['admin-email']) ? mb_strtolower(trim((string) $opts['admin-email'])) : '';
    if ($email !== '') {
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException("Email non valida: {$email}");
        }
        $exists = $pdo->prepare('SELECT COUNT(*) FROM users WHERE email = ?');
        $exists->execute([$email]);
        if ((int) $exists->fetchColumn() > 0) {
            echo "• L'utente {$email} esiste già: non lo ricreo\n";
        } else {
            $pwd = (string) ($opts['admin-password'] ?? '');
            if ($pwd === '') {
                echo "Password per {$email} (min. 8 caratteri): ";
                if (DIRECTORY_SEPARATOR === '/') system('stty -echo');
                $pwd = trim((string) fgets(STDIN));
                if (DIRECTORY_SEPARATOR === '/') system('stty echo');
                echo "\n";
            }
            if (mb_strlen($pwd) < 8) {
                throw new RuntimeException('La password deve avere almeno 8 caratteri');
            }
            $name = trim((string) ($opts['admin-name'] ?? 'Admin')) ?: 'Admin';
            $stmt = $pdo->prepare(
                'INSERT INTO users (id, email, password_hash, name, role, is_first_login, created_at)
                 VALUES (?, ?, ?, ?, \'admin\', ?, NOW())'
            );
            $stmt->execute([
                'u-' . bin2hex(random_bytes(8)),
                $email,
                password_hash($pwd, PASSWORD_BCRYPT),
                $name,
                isset($opts['admin-password']) ? 1 : 0,
            ]);
            echo "✓ Amministratore {$email} creato\n";
        }
    } else {
        echo "• Nessun admin creato: rilancia con --admin-email=... per crearne uno\n";
    }

    echo "\nFatto.\n";
} catch (Throwable $e) {
    fwrite(STDERR, '✗ ' . $e->getMessage() . "\n");
    exit(1);
}
