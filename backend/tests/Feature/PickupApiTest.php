<?php

namespace Tests\Feature;

use App\Models\BarcodeScan;
use App\Models\Employee;
use App\Models\Pickup;
use Database\Seeders\BarcodeFormatSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PickupApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(BarcodeFormatSeeder::class);
    }

    private function payload(array $override = []): array
    {
        return array_merge([
            'badge_number' => '30225753',
            'name' => 'Risma',
            'pickup_date' => '2026-11-11',
            'schedule' => 'night',
            'mc' => 'c10',
            'group_code' => 'J',
            'device_running' => 'P98150',
            'change_time' => '2026-11-11 07:20',
            'expired_date' => '2026-11-12',
            'expired_time' => '09:00',
        ], $override);
    }

    public function test_badge_scan_must_be_8_digits(): void
    {
        $this->postJson('/api/scans', ['field' => 'badge', 'raw_value' => 'ZF619395B11'])
            ->assertStatus(422);

        $this->postJson('/api/scans', ['field' => 'badge', 'raw_value' => " 30225753\r\n"])
            ->assertCreated()
            ->assertJson(['parsed_value' => '30225753']);
    }

    public function test_lot_tag_basic_type_is_accepted_and_logged(): void
    {
        $accepted = [
            'L8412J' => 'Basic Type',
            'P98150' => 'Basic Type',
            'P98135B' => 'Basic Type',
            'XYZ-UNKNOWN 1' => null, // format belum dikenal → disimpan apa adanya
        ];

        foreach ($accepted as $raw => $format) {
            $this->postJson('/api/scans', ['field' => 'lot_tag', 'raw_value' => (string) $raw])
                ->assertCreated()
                ->assertJson(['parsed_value' => (string) $raw, 'format_name' => $format]);
        }

        $this->assertSame(count($accepted), BarcodeScan::count());
    }

    public function test_other_lot_tag_barcodes_are_rejected_for_device_running(): void
    {
        $rejected = [
            'ZF619395B11' => 'Lot ID',
            'BTS7012-1EPA' => 'Sales Name',
            'PG-TSDSO-14-22' => 'Package / PlanPkgGrp',
            'PG-TSDSO-14' => 'Package / PlanPkgGrp',
            '95709020' => 'Product',
            '2649' => 'Date Code',
        ];

        foreach ($rejected as $raw => $format) {
            $this->postJson('/api/scans', ['field' => 'lot_tag', 'raw_value' => (string) $raw])
                ->assertStatus(422)
                ->assertJson(['format_name' => $format]);
        }

        $this->assertSame(0, BarcodeScan::count());
    }

    public function test_employee_lookup(): void
    {
        Employee::create(['badge_number' => '30204244', 'name' => 'Salma']);

        $this->getJson('/api/employees/30204244')->assertOk()->assertJson(['name' => 'Salma']);
        $this->getJson('/api/employees/99999999')->assertNotFound();
        $this->getJson('/api/employees/123')->assertStatus(422);
    }

    public function test_create_pickup_saves_employee_and_links_scans(): void
    {
        $scanId = $this->postJson('/api/scans', ['field' => 'lot_tag', 'raw_value' => 'P98150'])->json('id');

        $res = $this->postJson('/api/pickups', $this->payload(['scan_ids' => [$scanId]]))
            ->assertCreated()
            ->assertJson(['mc' => 'C10', 'pickup_date' => '2026-11-11', 'change_time' => '2026-11-11 07:20']);

        $this->assertDatabaseHas('employees', ['badge_number' => '30225753', 'name' => 'Risma']);
        $this->assertSame($res->json('id'), BarcodeScan::find($scanId)->pickup_id);

        // Nama dikoreksi manual → data karyawan ikut diperbarui.
        $this->postJson('/api/pickups', $this->payload(['name' => 'Risma Putri']))->assertCreated();
        $this->getJson('/api/employees/30225753')->assertJson(['name' => 'Risma Putri']);
    }

    public function test_validation(): void
    {
        $this->postJson('/api/pickups', $this->payload([
            'badge_number' => '1234567', 'schedule' => 'evening', 'group_code' => 'K',
        ]))->assertStatus(422)->assertJsonValidationErrors(['badge_number', 'schedule', 'group_code']);

        // Expired date/time boleh kosong.
        $this->postJson('/api/pickups', $this->payload(['expired_date' => '', 'expired_time' => null]))
            ->assertCreated();
    }

    public function test_right_page_fields_from_book(): void
    {
        $this->postJson('/api/pickups', $this->payload([
            'material' => 'solder', 'material_value' => ' 20.5 ', 'serial_no' => '277210', 'other' => '',
            'reason_code' => 1, 'alarm_sensor' => false, 'remarks' => 'empty',
            'sign_opr' => 'Risma', 'sign_tech' => '', 'sign_upe' => null,
        ]))->assertCreated()->assertJson([
            'expired_date' => '2026-11-12',
            'material' => 'solder', 'material_value' => '20.5', 'serial_no' => '277210', 'other' => null,
            'reason_code' => 1, 'alarm_sensor' => false, 'remarks' => 'empty',
            'sign_opr' => 'Risma', 'sign_tech' => null, 'sign_upe' => null,
        ]);

        // Alarm Sensor hanya berlaku untuk alasan 1.
        $this->postJson('/api/pickups', $this->payload(['reason_code' => '2', 'alarm_sensor' => true]))
            ->assertCreated()->assertJson(['reason_code' => 2, 'alarm_sensor' => null]);

        $this->postJson('/api/pickups', $this->payload(['material' => 'glue', 'reason_code' => 6]))
            ->assertStatus(422)->assertJsonValidationErrors(['material', 'reason_code']);

        $this->postJson('/api/pickups', $this->payload(['reason_code' => 1, 'alarm_sensor' => '']))
            ->assertStatus(422)->assertJsonValidationErrors(['alarm_sensor']);
    }

    public function test_list_filters_update_delete(): void
    {
        $this->postJson('/api/pickups', $this->payload());
        $this->postJson('/api/pickups', $this->payload(['badge_number' => '30224237', 'name' => 'Cesya', 'schedule' => 'morning', 'group_code' => 'H', 'pickup_date' => '2026-11-12']));

        $this->getJson('/api/pickups?search=cesya')->assertJsonCount(1, 'data');
        $this->getJson('/api/pickups?search=3022')->assertJsonCount(2, 'data');
        $this->getJson('/api/pickups?schedule=night')->assertJsonCount(1, 'data');
        $this->getJson('/api/pickups?group_code=H')->assertJsonCount(1, 'data');
        $this->getJson('/api/pickups?date_from=2026-11-12&date_to=2026-11-12')->assertJsonCount(1, 'data');
        $this->getJson('/api/pickups?all=1')->assertJsonCount(2, 'data');

        $id = Pickup::where('name', 'Cesya')->value('id');
        $this->putJson("/api/pickups/{$id}", $this->payload(['badge_number' => '30224237', 'name' => 'Cesya', 'mc' => 'D15']))
            ->assertOk()->assertJson(['mc' => 'D15']);

        $this->deleteJson("/api/pickups/{$id}")->assertOk();
        $this->assertSame(1, Pickup::count());
    }

    public function test_dashboard_and_reports(): void
    {
        $this->postJson('/api/pickups', $this->payload());
        $this->postJson('/api/pickups', $this->payload(['schedule' => 'morning', 'group_code' => 'H']));
        $this->postJson('/api/pickups', $this->payload(['pickup_date' => '2026-11-12']));

        $this->getJson('/api/dashboard')->assertOk()
            ->assertJson(['totals' => ['total' => 3, 'morning' => 1, 'night' => 2]])
            ->assertJsonCount(3, 'by_group')
            ->assertJsonCount(3, 'latest');

        $this->getJson('/api/reports?date_from=2026-11-11&date_to=2026-11-11')->assertOk()
            ->assertJson([
                'totals' => ['total' => 2],
                'by_date' => [['date' => '2026-11-11', 'total' => 2, 'morning' => 1, 'night' => 1]],
                'by_group' => [['group_code' => 'H', 'total' => 1], ['group_code' => 'I', 'total' => 0], ['group_code' => 'J', 'total' => 1]],
            ]);
    }
}
