<?php

namespace App\Http\Requests;

use App\Models\Pickup;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PickupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'badge_number' => trim((string) $this->input('badge_number')),
            'name' => trim((string) $this->input('name')),
            'mc' => strtoupper(trim((string) $this->input('mc'))),
            'device_running' => trim((string) $this->input('device_running')),
            'expired_date' => $this->input('expired_date') ?: null,
            'expired_time' => $this->input('expired_time') ?: null,
            ...$this->halamanKanan(),
        ]);
    }

    public function rules(): array
    {
        return [
            'badge_number' => ['required', 'regex:/^\d{8}$/'],
            'name' => ['required', 'string', 'max:100'],
            'pickup_date' => ['required', 'date_format:Y-m-d'],
            'schedule' => ['required', Rule::in(Pickup::SCHEDULES)],
            'mc' => ['required', 'string', 'max:20'],
            'group_code' => ['required', Rule::in(Pickup::GROUPS)],
            'device_running' => ['required', 'string', 'max:100'],
            'change_time' => ['required', 'date'],
            'expired_date' => ['nullable', 'date_format:Y-m-d'],
            'expired_time' => ['nullable', 'date_format:H:i,H:i:s'],
            'material' => ['nullable', Rule::in(Pickup::MATERIALS)],
            'material_value' => ['nullable', 'string', 'max:20'],
            'serial_no' => ['nullable', 'string', 'max:50'],
            'other' => ['nullable', 'string', 'max:100'],
            'reason_code' => ['nullable', 'integer', Rule::in(Pickup::REASONS)],
            'alarm_sensor' => ['nullable', 'boolean', 'required_if:reason_code,1'],
            'remarks' => ['nullable', 'string', 'max:255'],
            'sign_opr' => ['nullable', 'string', 'max:50'],
            'sign_tech' => ['nullable', 'string', 'max:50'],
            'sign_upe' => ['nullable', 'string', 'max:50'],
            'scan_ids' => ['sometimes', 'array'],
            'scan_ids.*' => ['integer'],
        ];
    }

    public function messages(): array
    {
        return [
            'badge_number.regex' => 'Badge Number harus 8 digit angka.',
            'schedule.in' => 'Schedule harus Morning atau Night.',
            'group_code.in' => 'Group hanya boleh H, I, atau J.',
            'material.in' => 'Jenis harus SMART 7, SOLDER, atau FUJI FILM.',
            'reason_code.in' => 'Reason To Change hanya boleh 1 sampai 5.',
            'alarm_sensor.required_if' => 'Pilih Alarm Sensor Yes atau No untuk alasan 1.',
        ];
    }

    /** Rapikan isian halaman kanan buku: teks dipangkas, kosong menjadi null. */
    private function halamanKanan(): array
    {
        $text = fn (string $key) => trim((string) $this->input($key)) ?: null;
        $reason = $this->input('reason_code');
        $reason = ($reason === null || $reason === '') ? null : $reason;
        $alarm = $this->input('alarm_sensor');

        return [
            'material' => $text('material'),
            'material_value' => $text('material_value'),
            'serial_no' => $text('serial_no'),
            'other' => $text('other'),
            'reason_code' => $reason,
            // Alarm Sensor Yes/No hanya berlaku untuk alasan 1 (Glue Empty, follow sensor).
            'alarm_sensor' => (string) $reason === '1' && $alarm !== null && $alarm !== '' ? $alarm : null,
            'remarks' => $text('remarks'),
            'sign_opr' => $text('sign_opr'),
            'sign_tech' => $text('sign_tech'),
            'sign_upe' => $text('sign_upe'),
        ];
    }
}
