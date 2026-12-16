<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Pickup extends Model
{
    public const SCHEDULES = ['morning', 'night'];
    public const GROUPS = ['H', 'I', 'J'];

    /** Kolom jenis di halaman kanan buku (SMART 7 / SOLDER / FUJI FILM). */
    public const MATERIALS = ['smart7', 'solder', 'fujifilm'];

    /**
     * Reason To Change sesuai catatan di buku:
     * 1 Glue Empty (follow sensor), 2 Glue Expired, 3 Glue Problem (bubble, etc),
     * 4 Change Device, 5 Other.
     */
    public const REASONS = [1, 2, 3, 4, 5];

    protected $fillable = [
        'employee_id',
        'badge_number',
        'name',
        'pickup_date',
        'schedule',
        'mc',
        'group_code',
        'device_running',
        'change_time',
        'expired_date',
        'expired_time',
        'material',
        'material_value',
        'serial_no',
        'other',
        'reason_code',
        'alarm_sensor',
        'remarks',
        'sign_opr',
        'sign_tech',
        'sign_upe',
    ];

    protected function casts(): array
    {
        return [
            'pickup_date' => 'date:Y-m-d',
            'change_time' => 'datetime:Y-m-d H:i',
            'expired_date' => 'date:Y-m-d',
            'reason_code' => 'integer',
            'alarm_sensor' => 'boolean',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function scans(): HasMany
    {
        return $this->hasMany(BarcodeScan::class);
    }
}
