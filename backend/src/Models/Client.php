<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use App\Casts\Encrypted;
use App\Casts\EncryptedJson;

class Client extends Model
{
    protected $table = 'clients';
    protected $guarded = [];
    public $incrementing = false;
    protected $keyType = 'string';

    protected $casts = [
        'goals' => 'array', // non sensibile (obiettivi generici)
        // Campi sensibili Art. 9 GDPR — cifrati a riposo (AES-256-CBC)
        'critical_points' => EncryptedJson::class,
        'birthdate' => Encrypted::class,
        'sport_history' => Encrypted::class,
        'injuries' => Encrypted::class,
        'medical_notes' => Encrypted::class,
    ];

    public function trainer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'trainer_id');
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(Session::class);
    }

    public function programs(): HasMany
    {
        return $this->hasMany(Program::class);
    }
}
