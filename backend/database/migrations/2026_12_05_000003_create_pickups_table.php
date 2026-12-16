<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pickups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->nullable()->constrained('employees')->nullOnDelete();
            // Badge & nama disimpan juga di sini agar riwayat tidak berubah.
            $table->char('badge_number', 8);
            $table->string('name', 100);
            $table->date('pickup_date');
            $table->string('schedule', 10);      // morning | night
            $table->string('mc', 20);            // DAC / DAG / CB
            $table->string('group_code', 1);     // H | I | J
            $table->string('device_running', 100);
            $table->dateTime('change_time');
            $table->date('return_date')->nullable();
            $table->time('return_time')->nullable();
            $table->timestamps();

            $table->index('pickup_date');
            $table->index('schedule');
            $table->index('group_code');
            $table->index('badge_number');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pickups');
    }
};
