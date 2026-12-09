<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property string $id
 * @property string $email
 * @property string|null $phone
 * @property string $password_hash
 * @property string $name
 * @property string $role (admin|trainer)
 * @property bool $is_first_login
 * @property string $created_at
 * @property string|null $updated_at
 */
class User extends Model
{
    protected $table = 'users';
    protected $keyType = 'string';
    public $incrementing = false;
    public $timestamps = false;

    protected $fillable = [
        'id', 'email', 'phone', 'password_hash', 'name', 'role', 'is_first_login', 'is_unlimited',
    ];

    protected $hidden = ['password_hash'];

    protected $casts = [
        'is_first_login' => 'boolean',
        'is_unlimited'   => 'boolean',
    ];

    public function clients(): HasMany
    {
        return $this->hasMany(Client::class, 'trainer_id');
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }
}
