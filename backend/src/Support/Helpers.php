<?php

declare(strict_types=1);

namespace App\Support;

final class Helpers
{
    /**
     * Slugify a string: "Mario Rossi" → "mario-rossi".
     */
    public static function slugify(string $text): string
    {
        $text = trim($text);
        // Transliterate accents
        $text = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text) ?: $text;
        $text = strtolower($text);
        $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? '';
        return trim($text, '-');
    }

    /**
     * Generate a UUID v4 string.
     */
    public static function uuid(): string
    {
        return \Ramsey\Uuid\Uuid::uuid4()->toString();
    }

    /**
     * Pick only the provided keys from an associative array.
     * Skips keys whose value is null/missing unless $includeNull is true.
     *
     * @param array<string, mixed> $source
     * @param array<int, string>   $keys
     * @return array<string, mixed>
     */
    public static function pick(array $source, array $keys, bool $includeNull = false): array
    {
        $out = [];
        foreach ($keys as $k) {
            if (array_key_exists($k, $source)) {
                if ($includeNull || $source[$k] !== null) {
                    $out[$k] = $source[$k];
                }
            }
        }
        return $out;
    }
}
