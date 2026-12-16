<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BarcodeFormat extends Model
{
    protected $fillable = ['name', 'field', 'pattern', 'extract_group', 'accept', 'priority', 'is_active'];

    protected function casts(): array
    {
        return [
            'extract_group' => 'integer',
            'accept' => 'boolean',
            'priority' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
