<?php

namespace Database\Seeders;

use App\Models\BarcodeFormat;
use Illuminate\Database\Seeder;

/**
 * Format barcode pada Lot Tag.
 *
 * Device Running diambil dari barcode BASIC TYPE (contoh: L8412J, P98150,
 * P98135B). Barcode lain di Lot Tag yang sama dikenali agar bisa ditolak
 * jika ter-scan ke kolom Device Running (accept = false).
 * Barcode yang tidak cocok dengan aturan mana pun tetap diterima apa adanya.
 * Jika ada jenis Basic Type baru yang bentuknya berbeda, ubah/tambah baris
 * di tabel barcode_formats.
 */
class BarcodeFormatSeeder extends Seeder
{
    public function run(): void
    {
        $formats = [
            ['name' => 'Basic Type',           'pattern' => '^[A-Z]\d{4,5}[A-Z]?$',          'accept' => true,  'priority' => 10],
            ['name' => 'Lot ID',               'pattern' => '^[A-Z]{2}\d{6}[A-Z]\d{2}$',     'accept' => false, 'priority' => 20],
            ['name' => 'Sales Name',           'pattern' => '^[A-Z]{2,5}\d{3,5}-[A-Z0-9]+$', 'accept' => false, 'priority' => 30],
            ['name' => 'Package / PlanPkgGrp', 'pattern' => '^PG-[A-Z0-9-]+$',               'accept' => false, 'priority' => 40],
            ['name' => 'Product',              'pattern' => '^\d{8}$',                       'accept' => false, 'priority' => 60],
            ['name' => 'Date Code',            'pattern' => '^\d{4}$',                       'accept' => false, 'priority' => 70],
        ];

        // Format lama yang sudah digabung ke "Basic Type".
        BarcodeFormat::where('field', 'lot_tag')->where('name', 'Device (P-code)')->delete();

        foreach ($formats as $format) {
            BarcodeFormat::updateOrCreate(
                ['name' => $format['name'], 'field' => 'lot_tag'],
                $format + ['extract_group' => 0, 'is_active' => true],
            );
        }
    }
}
