<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Menyelaraskan tabel pickups dengan buku pencatatan:
 * - Kolom "Expired Date / Time" sebelumnya keliru dinamai return_date / return_time.
 * - Menambah kolom halaman kanan buku: SMART 7 / SOLDER / FUJI FILM, Serial No., Other,
 *   Reason To Change (1–5, dengan Alarm Sensor Yes/No untuk alasan 1), Remarks,
 *   dan Sign OPR / TECH / UPE.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pickups', function (Blueprint $table) {
            $table->renameColumn('return_date', 'expired_date');
            $table->renameColumn('return_time', 'expired_time');
        });

        Schema::table('pickups', function (Blueprint $table) {
            $table->string('material', 10)->nullable()->after('expired_time');      // smart7 | solder | fujifilm
            $table->string('material_value', 20)->nullable()->after('material');    // angka yang ditulis di kolom tsb.
            $table->string('serial_no', 50)->nullable()->after('material_value');
            $table->string('other', 100)->nullable()->after('serial_no');
            $table->unsignedTinyInteger('reason_code')->nullable()->after('other'); // 1–5
            $table->boolean('alarm_sensor')->nullable()->after('reason_code');      // hanya untuk alasan 1
            $table->string('remarks', 255)->nullable()->after('alarm_sensor');
            $table->string('sign_opr', 50)->nullable()->after('remarks');
            $table->string('sign_tech', 50)->nullable()->after('sign_opr');
            $table->string('sign_upe', 50)->nullable()->after('sign_tech');
        });
    }

    public function down(): void
    {
        Schema::table('pickups', function (Blueprint $table) {
            $table->dropColumn([
                'material', 'material_value', 'serial_no', 'other', 'reason_code',
                'alarm_sensor', 'remarks', 'sign_opr', 'sign_tech', 'sign_upe',
            ]);
        });

        Schema::table('pickups', function (Blueprint $table) {
            $table->renameColumn('expired_date', 'return_date');
            $table->renameColumn('expired_time', 'return_time');
        });
    }
};
