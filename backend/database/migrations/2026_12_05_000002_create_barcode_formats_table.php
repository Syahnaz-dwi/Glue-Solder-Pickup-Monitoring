<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Aturan pengenalan isi barcode. Setiap baris berisi regex untuk
     * mengenali jenis barcode dan bagian (capture group) yang diambil
     * sebagai nilai kolom. Format baru cukup ditambah di tabel ini.
     */
    public function up(): void
    {
        Schema::create('barcode_formats', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('field', 20)->default('lot_tag'); // badge | lot_tag
            $table->string('pattern', 255);                  // regex tanpa delimiter
            $table->unsignedSmallInteger('extract_group')->default(0);
            // true = boleh masuk ke kolom; false = dikenali tapi ditolak
            // (mis. barcode Lot ID/Product di kolom Device Running).
            $table->boolean('accept')->default(true);
            $table->unsignedSmallInteger('priority')->default(100); // kecil = dicek dulu
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['field', 'is_active', 'priority']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('barcode_formats');
    }
};
