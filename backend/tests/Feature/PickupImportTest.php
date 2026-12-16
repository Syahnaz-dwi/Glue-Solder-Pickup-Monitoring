<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\Pickup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PickupImportTest extends TestCase
{
    use RefreshDatabase;

    private function row(array $o = []): array
    {
        return array_merge([
            'row' => 6,
            'badge_number' => '30225753',
            'name' => 'Risma',
            'pickup_date' => '2026-11-11',
            'schedule' => 'night',
            'mc' => 'C10',
            'group_code' => 'J',
            'device_running' => 'P98150',
            'change_clock' => '07:20',
            'expired_date' => '2026-11-12',
            'expired_time' => '09:00',
        ], $o);
    }

    public function test_preview_does_not_save_and_reports_errors(): void
    {
        $res = $this->postJson('/api/pickups/import', ['dry_run' => true, 'rows' => [
            $this->row(),
            $this->row(['badge_number' => '1234', 'schedule' => '', 'group_code' => 'K']),
        ]])->assertOk();

        $res->assertJson(['summary' => ['total' => 2, 'valid' => 1, 'invalid' => 1, 'imported' => 0]]);
        $this->assertCount(3, $res->json('rows.1.errors'));
        $this->assertSame(0, Pickup::count());
    }

    public function test_import_saves_rows_and_employees_and_skips_reimport(): void
    {
        // Baris kembar di dalam file (seperti no. 27 & 28 di buku) tetap diimport dua-duanya.
        $rows = [
            $this->row(),
            $this->row(['badge_number' => '30225766', 'name' => 'Sapna', 'schedule' => 'morning', 'group_code' => 'H', 'mc' => 'C11', 'device_running' => 'P9801T', 'change_clock' => '06:05']),
            $this->row(['badge_number' => '30225766', 'name' => 'Sapna', 'schedule' => 'morning', 'group_code' => 'H', 'mc' => 'C11', 'device_running' => 'P9801T', 'change_clock' => '06:05']),
        ];

        $this->postJson('/api/pickups/import', ['dry_run' => false, 'rows' => $rows])
            ->assertOk()
            ->assertJson(['summary' => ['imported' => 3, 'duplicate' => 0]]);

        $this->assertSame(3, Pickup::count());
        $this->assertSame('Sapna', Employee::where('badge_number', '30225766')->value('name'));
        // Morning 06:05 tetap di tanggal pickup.
        $this->assertSame('2026-11-11 06:05', Pickup::where('mc', 'C11')->first()->change_time->format('Y-m-d H:i'));

        // Import file yang sama lagi → semua duplikat, tidak ada yang bertambah.
        $this->postJson('/api/pickups/import', ['dry_run' => false, 'rows' => $rows])
            ->assertOk()
            ->assertJson(['summary' => ['imported' => 0, 'duplicate' => 3]]);
        $this->assertSame(3, Pickup::count());

        // Satu baris kembar ekstra → hanya kelebihannya yang diimport.
        $rows[] = $rows[2];
        $this->postJson('/api/pickups/import', ['dry_run' => false, 'rows' => $rows])
            ->assertJson(['summary' => ['imported' => 1, 'duplicate' => 3]]);
    }

    public function test_import_right_page_fields(): void
    {
        $res = $this->postJson('/api/pickups/import', ['dry_run' => false, 'rows' => [
            $this->row(['material' => 'solder', 'material_value' => '20.5', 'serial_no' => '277210',
                'reason_code' => '1', 'alarm_sensor' => 'no', 'remarks' => 'empty', 'sign_opr' => 'R']),
            $this->row(['badge_number' => '30225766', 'material' => 'multi', 'reason_code' => 'multi']),
        ]])->assertOk()->assertJson(['summary' => ['imported' => 1, 'invalid' => 1]]);

        $this->assertCount(2, $res->json('rows.1.errors'));
        $p = Pickup::first();
        $this->assertSame(['solder', '20.5', '277210', 1, false, 'empty', 'R'],
            [$p->material, $p->material_value, $p->serial_no, $p->reason_code, $p->alarm_sensor, $p->remarks, $p->sign_opr]);
    }

    public function test_night_change_time_after_midnight_is_next_day(): void
    {
        $this->postJson('/api/pickups/import', ['dry_run' => false, 'rows' => [
            $this->row(['change_clock' => '01:14']),
        ]])->assertOk();

        $this->assertSame('2026-11-12 01:14', Pickup::first()->change_time->format('Y-m-d H:i'));
    }
}
