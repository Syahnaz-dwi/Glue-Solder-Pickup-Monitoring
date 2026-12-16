<?php

namespace App\Services;

use App\Models\BarcodeFormat;

/**
 * Mencocokkan isi barcode dengan aturan di tabel barcode_formats.
 * Jika tidak ada aturan yang cocok, isi barcode dipakai apa adanya.
 */
class BarcodeParser
{
    /**
     * @return array{parsed_value: string, format: ?BarcodeFormat}
     */
    public function parse(string $field, string $raw): array
    {
        $value = trim($raw);

        $formats = BarcodeFormat::query()
            ->where('field', $field)
            ->where('is_active', true)
            ->orderBy('priority')
            ->orderBy('id')
            ->get();

        foreach ($formats as $format) {
            $regex = '~'.str_replace('~', '\~', $format->pattern).'~u';

            if (@preg_match($regex, $value, $matches) === 1) {
                $extracted = $matches[$format->extract_group] ?? $matches[0];

                return ['parsed_value' => trim($extracted), 'format' => $format];
            }
        }

        return ['parsed_value' => $value, 'format' => null];
    }
}
