<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('barcode_scans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pickup_id')->nullable()->constrained('pickups')->nullOnDelete();
            $table->string('field', 20);              // badge | lot_tag
            $table->text('raw_value');                // isi asli barcode
            $table->string('parsed_value', 255);      // nilai yang masuk ke form
            $table->foreignId('barcode_format_id')->nullable()->constrained('barcode_formats')->nullOnDelete();
            $table->string('input_method', 10)->default('scanner'); // scanner | manual
            $table->timestamp('scanned_at')->useCurrent();
            $table->timestamps();

            $table->index(['field', 'scanned_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('barcode_scans');
    }
};
