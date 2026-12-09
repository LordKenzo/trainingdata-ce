<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StrengthPoint extends Model
{
    protected $table = 'strength_points';
    protected $guarded = [];
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;
}
