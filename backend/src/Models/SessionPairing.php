<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $group_id
 * @property string $pairing_type  superset|triset|complex
 * @property int    $order_index
 * @property int    $rounds
 * @property int    $rest_sec
 */
class SessionPairing extends Model
{
    protected $table = 'session_pairings';
    protected $keyType = 'string';
    public $incrementing = false;
    public $timestamps = false;

    protected $fillable = [
        'id', 'group_id', 'pairing_type', 'order_index', 'rounds', 'rest_sec',
    ];

    protected $casts = [
        'order_index' => 'integer',
        'rounds'      => 'integer',
        'rest_sec'    => 'integer',
    ];

    public function group(): BelongsTo
    {
        return $this->belongsTo(SessionGroup::class, 'group_id');
    }

    public function exercises(): HasMany
    {
        return $this->hasMany(SessionGroupExercise::class, 'pairing_id')->orderBy('order_index');
    }
}
