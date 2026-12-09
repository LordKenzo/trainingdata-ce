<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string      $id
 * @property string      $session_id
 * @property int         $order_index
 * @property string|null $label        nome sezione (es. "Mobilità", "Allenamento")
 * @property int         $rounds       > 1 = circuito
 * @property int         $rest_between_rounds_sec
 * @property string|null $notes
 */
class SessionGroup extends Model
{
    protected $table = 'session_groups';
    protected $keyType = 'string';
    public $incrementing = false;
    public $timestamps = false;

    protected $fillable = [
        'id', 'session_id', 'order_index', 'label', 'rounds', 'rest_between_rounds_sec', 'notes',
        'format', 'interval_sec', 'duration_sec', 'work_sec', 'rest_sec',
    ];

    /** Formati di blocco: standard = serie classiche, gli altri hanno un timer e un risultato. */
    public const FORMATS = ['standard', 'emom', 'amrap', 'tabata', 'for_time', 'intervals'];

    protected $casts = [
        'rounds'                  => 'integer',
        'rest_between_rounds_sec' => 'integer',
        'order_index'             => 'integer',
        'interval_sec'            => 'integer',
        'duration_sec'            => 'integer',
        'work_sec'                => 'integer',
        'rest_sec'                => 'integer',
    ];

    public function session(): BelongsTo
    {
        return $this->belongsTo(Session::class);
    }

    /** Esercizi standalone (senza pairing). */
    public function exercises(): HasMany
    {
        return $this->hasMany(SessionGroupExercise::class, 'group_id')
            ->whereNull('pairing_id')
            ->orderBy('order_index');
    }

    /** Tutti gli esercizi del gruppo (standalone + in pairing). */
    public function allExercises(): HasMany
    {
        return $this->hasMany(SessionGroupExercise::class, 'group_id')->orderBy('order_index');
    }

    public function pairings(): HasMany
    {
        return $this->hasMany(SessionPairing::class, 'group_id')->orderBy('order_index');
    }
}
