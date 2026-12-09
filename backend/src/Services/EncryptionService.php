<?php

declare(strict_types=1);

namespace App\Services;

/**
 * EncryptionService — AES-256-CBC su campi sensibili (Art. 32 GDPR).
 *
 * Formato output:  "enc:v1:" + base64(IV . CIPHERTEXT)
 *  - prefisso "enc:v1:" identifica i blob cifrati e permette migrazioni
 *    idempotenti / convivenza con plaintext legacy durante la transizione
 *  - IV (16 bytes) random per ogni encrypt
 *  - CIPHERTEXT = openssl_encrypt(plaintext, aes-256-cbc, key, RAW, iv)
 *
 * Chiave: ENCRYPTION_KEY in .env, generata con `openssl rand -base64 32`.
 * MAI committare in VCS. Senza chiave i dati sono persi.
 */
class EncryptionService
{
    private const PREFIX = 'enc:v1:';
    private const CIPHER = 'aes-256-cbc';
    private const IV_LEN = 16;

    private static ?string $cachedKey = null;

    private static function key(): string
    {
        if (self::$cachedKey !== null) return self::$cachedKey;
        $raw = $_ENV['ENCRYPTION_KEY'] ?? getenv('ENCRYPTION_KEY') ?: '';
        if ($raw === '') {
            throw new \RuntimeException(
                'ENCRYPTION_KEY non configurata in .env — genera con `openssl rand -base64 32`'
            );
        }
        // Accetta sia base64 che chiave raw esadecimale; normalizza a 32 bytes.
        $decoded = base64_decode($raw, true);
        if ($decoded === false || strlen($decoded) !== 32) {
            // Fallback: hash della stringa per ottenere 32 bytes deterministici.
            // Non ideale ma evita crash su chiavi malformate.
            $decoded = hash('sha256', $raw, true);
        }
        return self::$cachedKey = $decoded;
    }

    public static function isEncrypted(?string $value): bool
    {
        return is_string($value) && str_starts_with($value, self::PREFIX);
    }

    public static function encrypt(?string $plaintext): ?string
    {
        if ($plaintext === null || $plaintext === '') return $plaintext;
        if (self::isEncrypted($plaintext)) return $plaintext; // idempotente
        $iv = random_bytes(self::IV_LEN);
        $cipher = openssl_encrypt($plaintext, self::CIPHER, self::key(), OPENSSL_RAW_DATA, $iv);
        if ($cipher === false) {
            throw new \RuntimeException('openssl_encrypt failed: ' . openssl_error_string());
        }
        return self::PREFIX . base64_encode($iv . $cipher);
    }

    public static function decrypt(?string $value): ?string
    {
        if ($value === null || $value === '') return $value;
        if (!self::isEncrypted($value)) return $value; // legacy plaintext: passa as-is
        $blob = base64_decode(substr($value, strlen(self::PREFIX)), true);
        if ($blob === false || strlen($blob) <= self::IV_LEN) {
            throw new \RuntimeException('Encrypted blob malformato');
        }
        $iv = substr($blob, 0, self::IV_LEN);
        $cipher = substr($blob, self::IV_LEN);
        $plain = openssl_decrypt($cipher, self::CIPHER, self::key(), OPENSSL_RAW_DATA, $iv);
        if ($plain === false) {
            throw new \RuntimeException('openssl_decrypt failed — chiave errata o dato corrotto?');
        }
        return $plain;
    }
}
