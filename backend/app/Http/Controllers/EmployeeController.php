<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use Illuminate\Http\JsonResponse;

class EmployeeController extends Controller
{
    /** Cari nama karyawan berdasarkan Badge Number (8 digit). */
    public function show(string $badge): JsonResponse
    {
        if (! preg_match('/^\d{8}$/', $badge)) {
            return response()->json(['message' => 'Badge Number harus 8 digit angka.'], 422);
        }

        $employee = Employee::where('badge_number', $badge)->first();

        if (! $employee) {
            return response()->json(['message' => 'Badge belum terdaftar. Isi nama secara manual.'], 404);
        }

        return response()->json($employee);
    }
}
