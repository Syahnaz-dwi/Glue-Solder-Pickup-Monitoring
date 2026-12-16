<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BarcodeScan extends Model
{
    protected $fillable = [
        'pickup_id',
        'field',
        'raw_value',
        'parsed_value',
        'barcode_format_id',
        'input_method',
        'scanned_at',
    ];

    protected function casts(): array
    {
        return ['scanned_at' => 'datetime'];
    }

    public function pickup(): BelongsTo
    {
        return $this->belongsTo(Pickup::class);
    }

    public function format(): BelongsTo
    {
        return $this->belongsTo(BarcodeFormat::class, 'barcode_format_id');
    }
}
