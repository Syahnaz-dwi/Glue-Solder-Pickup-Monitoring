<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\Pickup;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

/**
 * Import data pickup dari Excel (format buku pencatatan / template export).
 *
 * File Excel dibaca di browser; endpoint ini menerima baris-barisnya,
 * memvalidasi, menandai duplikat, lalu (jika dry_run = false) menyimpan.
 *
 * Duplikat: baris yang sama persis dengan data yang SUDAH ADA di database.
 * Baris kembar di dalam satu file tetap diimport (bisa memang 2 pengambilan),
 * sehingga mengimport file yang sama dua kali tidak menggandakan data.
 */
class PickupImportController extends Controller
{
    private const MAX_ROWS = 5000;

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'rows' => ['required', 'array', 'min:1', 'max:'.self::MAX_ROWS],
            'rows.*' => ['array'],
            'dry_run' => ['required', 'boolean'],
        ], [
            'rows.required' => 'Tidak ada baris data di file.',
            'rows.min' => 'Tidak ada baris data di file.',
            'rows.max' => 'Maksimal '.self::MAX_ROWS.' baris per import.',
        ]);

        $results = [];
        foreach ($request->input('rows') as $i => $raw) {
            $results[] = $this->check((array) $raw, $i);
        }

        $this->markDuplicates($results);

        $imported = 0;
        if (! $request->boolean('dry_run')) {
            $imported = DB::transaction(function () use (&$results) {
                $count = 0;
                foreach ($results as &$r) {
                    if ($r['status'] !== 'valid') {
                        continue;
                    }
                    $employee = Employee::updateOrCreate(
                        ['badge_number' => $r['data']['badge_number']],
                        ['name' => $r['data']['name']],
                    );
                    Pickup::create($r['data'] + ['employee_id' => $employee->id]);
                    $r['status'] = 'imported';
                    $count++;
                }

                return $count;
            });
        }

        $count = fn (string $status) => count(array_filter($results, fn ($r) => $r['status'] === $status));

        return response()->json([
            'summary' => [
                'total' => count($results),
                'valid' => $count('valid'),
                'imported' => $imported,
                'duplicate' => $count('duplicate'),
                'invalid' => $count('invalid'),
            ],
            'rows' => array_map(fn ($r) => array_diff_key($r, ['key' => true]), $results),
        ]);
    }

    /** Validasi satu baris dan bentuk data siap simpan. */
    private function check(array $raw, int $index): array
    {
        $row = [
            'badge_number' => trim((string) ($raw['badge_number'] ?? '')),
            'name' => trim((string) ($raw['name'] ?? '')),
            'pickup_date' => trim((string) ($raw['pickup_date'] ?? '')),
            'schedule' => trim((string) ($raw['schedule'] ?? '')),
            'mc' => strtoupper(trim((string) ($raw['mc'] ?? ''))),
            'group_code' => strtoupper(trim((string) ($raw['group_code'] ?? ''))),
            'device_running' => trim((string) ($raw['device_running'] ?? '')),
            'change_clock' => trim((string) ($raw['change_clock'] ?? '')),
            'expired_date' => trim((string) ($raw['expired_date'] ?? '')) ?: null,
            'expired_time' => trim((string) ($raw['expired_time'] ?? '')) ?: null,
            // Halaman kanan buku (opsional; file lama tanpa kolom ini tetap bisa diimport).
            'material' => trim((string) ($raw['material'] ?? '')) ?: null,
            'material_value' => trim((string) ($raw['material_value'] ?? '')) ?: null,
            'serial_no' => trim((string) ($raw['serial_no'] ?? '')) ?: null,
            'other' => trim((string) ($raw['other'] ?? '')) ?: null,
            'reason_code' => trim((string) ($raw['reason_code'] ?? '')) ?: null,
            'alarm_sensor' => trim((string) ($raw['alarm_sensor'] ?? '')) ?: null,
            'remarks' => trim((string) ($raw['remarks'] ?? '')) ?: null,
            'sign_opr' => trim((string) ($raw['sign_opr'] ?? '')) ?: null,
            'sign_tech' => trim((string) ($raw['sign_tech'] ?? '')) ?: null,
            'sign_upe' => trim((string) ($raw['sign_upe'] ?? '')) ?: null,
        ];

        $validator = Validator::make($row, [
            'badge_number' => ['required', 'regex:/^\d{8}$/'],
            'name' => ['required', 'max:100'],
            'pickup_date' => ['required', 'date_format:Y-m-d'],
            'schedule' => ['required', Rule::in(Pickup::SCHEDULES)],
            'mc' => ['required', 'max:20'],
            'group_code' => ['required', Rule::in(Pickup::GROUPS)],
            'device_running' => ['required', 'max:100'],
            'change_clock' => ['required', 'date_format:H:i'],
            'expired_date' => ['nullable', 'date_format:Y-m-d'],
            'expired_time' => ['nullable', 'date_format:H:i'],
            'material' => ['nullable', Rule::in(Pickup::MATERIALS)],
            'material_value' => ['nullable', 'max:20'],
            'serial_no' => ['nullable', 'max:50'],
            'other' => ['nullable', 'max:100'],
            'reason_code' => ['nullable', Rule::in(array_map('strval', Pickup::REASONS))],
            'alarm_sensor' => ['nullable', Rule::in(['yes', 'no'])],
            'remarks' => ['nullable', 'max:255'],
            'sign_opr' => ['nullable', 'max:50'],
            'sign_tech' => ['nullable', 'max:50'],
            'sign_upe' => ['nullable', 'max:50'],
        ], [
            'badge_number.required' => 'Badge Number kosong.',
            'badge_number.regex' => 'Badge Number harus 8 digit angka.',
            'name.required' => 'Name kosong.',
            'pickup_date.required' => 'Date kosong.',
            'pickup_date.date_format' => 'Date tidak terbaca (gunakan DD/MM/YYYY).',
            'schedule.required' => 'Centang salah satu MRNG atau NGHT.',
            'schedule.in' => 'MRNG dan NGHT tidak boleh dicentang dua-duanya.',
            'mc.required' => 'MC kosong.',
            'group_code.required' => 'Group kosong.',
            'group_code.in' => 'Group hanya boleh H, I, atau J.',
            'device_running.required' => 'Device Running kosong.',
            'change_clock.required' => 'Change Time kosong.',
            'change_clock.date_format' => 'Change Time tidak terbaca (gunakan HH:MM).',
            'expired_date.date_format' => 'Expired Date tidak terbaca (gunakan DD/MM/YYYY).',
            'expired_time.date_format' => 'Expired Time tidak terbaca (gunakan HH:MM).',
            'material.in' => 'Hanya satu dari kolom SMART 7, SOLDER, atau FUJI FILM yang boleh diisi.',
            'reason_code.in' => 'Reason To Change hanya boleh dicentang satu kolom.',
            'alarm_sensor.in' => 'Alarm Sensor hanya boleh dicentang Yes atau No.',
        ]);

        $base = ['index' => $index, 'row' => $raw['row'] ?? null, 'input' => $row];

        if ($validator->fails()) {
            return $base + ['status' => 'invalid', 'errors' => $validator->errors()->all(), 'data' => null, 'key' => null];
        }

        // Change Time di buku hanya berisi jam. Tanggalnya = Date (pickup);
        // untuk shift Night, jam 00:00–06:59 dianggap hari berikutnya.
        $change = Carbon::createFromFormat('Y-m-d H:i', $row['pickup_date'].' '.$row['change_clock']);
        if ($row['schedule'] === 'night' && $change->hour < 7) {
            $change->addDay();
        }

        $data = [
            'badge_number' => $row['badge_number'],
            'name' => $row['name'],
            'pickup_date' => $row['pickup_date'],
            'schedule' => $row['schedule'],
            'mc' => $row['mc'],
            'group_code' => $row['group_code'],
            'device_running' => $row['device_running'],
            'change_time' => $change->format('Y-m-d H:i'),
            'expired_date' => $row['expired_date'],
            'expired_time' => $row['expired_time'],
            'material' => $row['material'],
            'material_value' => $row['material_value'],
            'serial_no' => $row['serial_no'],
            'other' => $row['other'],
            'reason_code' => $row['reason_code'] === null ? null : (int) $row['reason_code'],
            'alarm_sensor' => $row['reason_code'] === '1' && $row['alarm_sensor'] !== null ? $row['alarm_sensor'] === 'yes' : null,
            'remarks' => $row['remarks'],
            'sign_opr' => $row['sign_opr'],
            'sign_tech' => $row['sign_tech'],
            'sign_upe' => $row['sign_upe'],
        ];

        return $base + ['status' => 'valid', 'errors' => [], 'data' => $data, 'key' => $this->key($data)];
    }

    /** Tandai baris yang sudah ada di database (dihitung per jumlah kemunculan). */
    private function markDuplicates(array &$results): void
    {
        $dates = array_filter(array_map(fn ($r) => $r['data']['pickup_date'] ?? null, $results));
        if (! $dates) {
            return;
        }

        $existing = [];
        Pickup::whereDate('pickup_date', '>=', min($dates))
            ->whereDate('pickup_date', '<=', max($dates))
            ->get()
            ->each(function (Pickup $p) use (&$existing) {
                $key = $this->key([
                    'badge_number' => $p->badge_number,
                    'pickup_date' => $p->pickup_date->format('Y-m-d'),
                    'schedule' => $p->schedule,
                    'mc' => $p->mc,
                    'group_code' => $p->group_code,
                    'device_running' => $p->device_running,
                    'change_time' => $p->change_time->format('Y-m-d H:i'),
                    'expired_date' => $p->expired_date?->format('Y-m-d'),
                    'expired_time' => $p->expired_time ? substr($p->expired_time, 0, 5) : null,
                ]);
                $existing[$key] = ($existing[$key] ?? 0) + 1;
            });

        foreach ($results as &$r) {
            if ($r['status'] === 'valid' && ($existing[$r['key']] ?? 0) > 0) {
                $existing[$r['key']]--;
                $r['status'] = 'duplicate';
                $r['errors'] = ['Data ini sudah ada, dilewati.'];
            }
        }
    }

    private function key(array $d): string
    {
        return implode('|', [
            $d['badge_number'], $d['pickup_date'], $d['schedule'], $d['mc'], $d['group_code'],
            $d['device_running'], $d['change_time'], $d['expired_date'] ?? '', $d['expired_time'] ?? '',
        ]);
    }
}
