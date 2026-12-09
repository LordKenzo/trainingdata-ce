<?php

declare(strict_types=1);

namespace App\Casts;

use App\Services\EncryptionService;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;

/**
 * Cast Eloquent — campo stringa cifrato a riposo (AES-256-CBC).
 * Trasparente: il codice applicativo legge/scrive plaintext.
 * Plaintext legacy (non ancora migrato) viene passato as-is in lettura.
 */
class Encrypted implements CastsAttributes
{
    public function get(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        return EncryptionService::decrypt(is_string($value) ? $value : null);
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        if ($value === null || $value === '') return $value;
        return EncryptionService::encrypt((string) $value);
    }
}
