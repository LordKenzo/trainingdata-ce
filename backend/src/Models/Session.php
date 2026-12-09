<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Session extends Model
{
    protected $table = 'sessions';
    protected $guarded = [];
    public $incrementing = false;
    protected $keyType = 'string';

    protected $casts = [
        'variant'                 => 'boolean',
        'date'                    => 'date:Y-m-d',
        'next_session_date'       => 'date:Y-m-d',
        'rounds'                  => 'integer',
        'rest_between_rounds_sec' => 'integer',
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function groups(): HasMany
    {
        return $this->hasMany(SessionGroup::class)->orderBy('order_index');
    }
}
