<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Exercise extends Model
{
    protected $table = 'exercises';
    protected $guarded = [];
    public $incrementing = false;
    protected $keyType = 'string';

    /** Schemi motori ammessi (colonna movement_pattern). */
    public const MOVEMENT_PATTERNS = [
        'squat', 'hinge', 'lunge', 'horizontal_push', 'horizontal_pull', 'vertical_push', 'vertical_pull',
        'carry', 'rotation', 'anti_rotation', 'anti_extension', 'locomotion',
    ];

    /** Valore valido o null (stringa vuota / valore sconosciuto → null). */
    public static function normalizePattern(mixed $v): ?string
    {
        return is_string($v) && in_array($v, self::MOVEMENT_PATTERNS, true) ? $v : null;
    }

    public function muscles(): BelongsToMany
    {
        return $this->belongsToMany(
            MuscleGroup::class,
            'exercise_muscle',
            'exercise_id',
            'muscle_id'
        )->withPivot('role');
    }

    public function equipments(): BelongsToMany
    {
        return $this->belongsToMany(
            GlobalListItem::class,
            'exercise_equipment',
            'exercise_id',
            'equipment_id',
            'id',
            'id'
        )->where('global_list_items.list_key', 'equipments');
    }
}
