<?php

declare(strict_types=1);

namespace App\Casts;

use App\Services\EncryptionService;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;

/**
 * Cast Eloquent — array/oggetto JSON cifrato a riposo.
 * Pipeline lettura: blob_db → decrypt → json_decode → array
 * Pipeline scrittura: array → json_encode → encrypt → blob_db
 *
 * Compatibile con plaintext JSON legacy (Eloquent default $casts ['critical_points' => 'array']):
 * se il valore non è cifrato, lo decodifica come JSON; in scrittura, lo cifra.
 */
class EncryptedJson implements CastsAttributes
{
    public function get(Model $model, string $key, mixed $value, array $attributes): array
    {
        if ($value === null || $value === '') return [];
        $plain = EncryptionService::decrypt(is_string($value) ? $value : null);
        if ($plain === null || $plain === '') return [];
        $decoded = json_decode($plain, true);
        return is_array($decoded) ? $decoded : [];
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        if ($value === null) return null;
        $json = is_string($value) ? $value : json_encode($value, JSON_UNESCAPED_UNICODE);
        if ($json === false || $json === '' || $json === '[]' || $json === 'null') return null;
        return EncryptionService::encrypt($json);
    }
}
