<?php

namespace App\Http\Controllers;

use App\Models\BarcodeScan;
use App\Services\BarcodeParser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BarcodeScanController extends Controller
{
    /**
     * Mencatat satu hasil scan, mengolahnya sesuai barcode_formats,
     * lalu mengembalikan nilai yang harus dimasukkan ke form.
     */
    public function store(Request $request, BarcodeParser $parser): JsonResponse
    {
        $data = $request->validate([
            'field' => ['required', 'in:badge,lot_tag'],
            'raw_value' => ['required', 'string', 'max:2000'],
            'input_method' => ['nullable', 'in:scanner,manual'],
        ]);

        $result = $parser->parse($data['field'], $data['raw_value']);

        if ($data['field'] === 'badge' && ! preg_match('/^\d{8}$/', $result['parsed_value'])) {
            return response()->json([
                'message' => 'Hasil scan bukan Badge Number (harus 8 digit angka): '.$result['parsed_value'],
            ], 422);
        }

        // Barcode Lot Tag yang dikenali tapi bukan untuk Device Running (Basic Type).
        if ($result['format'] && ! $result['format']->accept) {
            return response()->json([
                'message' => "Yang ter-scan barcode {$result['format']->name} ({$result['parsed_value']}), bukan Basic Type. "
                    .'Scan barcode BASIC TYPE pada Lot Tag.',
                'format_name' => $result['format']->name,
            ], 422);
        }

        $scan = BarcodeScan::create([
            'field' => $data['field'],
            'raw_value' => $data['raw_value'],
            'parsed_value' => mb_substr($result['parsed_value'], 0, 255),
            'barcode_format_id' => $result['format']?->id,
            'input_method' => $data['input_method'] ?? 'scanner',
            'scanned_at' => now(),
        ]);

        return response()->json([
            'id' => $scan->id,
            'field' => $scan->field,
            'raw_value' => $scan->raw_value,
            'parsed_value' => $scan->parsed_value,
            'format_name' => $result['format']?->name,
        ], 201);
    }
}
