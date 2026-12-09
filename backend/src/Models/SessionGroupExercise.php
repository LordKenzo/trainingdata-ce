<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string $group_id
 * @property int    $order_index
 * @property string $exercise_id
 * @property string $load_type  (duration|interval|load|laps)
 * @property int|null $duration_sec
 * @property int|null $work_sec
 * @property int|null $rest_sec
 * @property int|null $sets
 * @property int|null $reps
 * @property int|null $laps
 * @property int|null $intensity_pct
 * @property float|null $weight_kg
 * @property string|null $load_text
 * @property bool   $is_new
 * @property string $status  (ok|warning|fail)
 * @property string|null $feedback_text
 */
class SessionGroupExercise extends Model
{
    protected $table = 'session_group_exercises';
    protected $keyType = 'string';
    public $incrementing = false;
    public $timestamps = false;

    protected $fillable = [
        'id', 'group_id', 'order_index', 'exercise_id', 'load_type',
        'duration_sec', 'work_sec', 'rest_sec', 'sets', 'reps', 'laps', 'intensity_pct',
        'weight_kg', 'load_text', 'is_new', 'status', 'feedback_text',
    ];

    protected $casts = [
        'order_index'  => 'integer',
        'duration_sec' => 'integer',
        'work_sec'     => 'integer',
        'rest_sec'     => 'integer',
        'sets'         => 'integer',
        'reps'         => 'integer',
        'laps'         => 'integer',
        'intensity_pct' => 'integer',
        'weight_kg'    => 'float',
        'distance_m'   => 'integer',
        'pace_sec_km'  => 'integer',
        'is_new'       => 'boolean',
    ];

    public function group(): BelongsTo
    {
        return $this->belongsTo(SessionGroup::class);
    }

    public function exercise(): BelongsTo
    {
        return $this->belongsTo(Exercise::class);
    }
}
