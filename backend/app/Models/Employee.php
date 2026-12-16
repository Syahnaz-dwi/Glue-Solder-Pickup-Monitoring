<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{
    protected $fillable = ['badge_number', 'name'];

    public function pickups(): HasMany
    {
        return $this->hasMany(Pickup::class);
    }
}
