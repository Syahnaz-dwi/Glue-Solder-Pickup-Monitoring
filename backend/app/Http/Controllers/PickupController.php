<?php

namespace App\Http\Controllers;

use App\Http\Requests\PickupRequest;
use App\Models\BarcodeScan;
use App\Models\Employee;
use App\Models\Pickup;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PickupController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'schedule' => ['nullable', 'in:morning,night'],
            'group_code' => ['nullable', 'in:H,I,J'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:200'],
            'all' => ['nullable', 'boolean'],
        ]);

        $query = $this->filtered($request)->orderByDesc('pickup_date')->orderByDesc('id');

        // all=1 dipakai untuk export Excel (seluruh data sesuai filter).
        if ($request->boolean('all')) {
            return response()->json(['data' => $query->limit(20000)->get()]);
        }

        return response()->json($query->paginate($request->integer('per_page', 25)));
    }

    public function store(PickupRequest $request): JsonResponse
    {
        $pickup = DB::transaction(fn () => $this->save(new Pickup, $request->validated()));

        return response()->json($pickup, 201);
    }

    public function show(Pickup $pickup): JsonResponse
    {
        return response()->json($pickup->load('scans'));
    }

    public function update(PickupRequest $request, Pickup $pickup): JsonResponse
    {
        $pickup = DB::transaction(fn () => $this->save($pickup, $request->validated()));

        return response()->json($pickup);
    }

    public function destroy(Pickup $pickup): JsonResponse
    {
        $pickup->delete();

        return response()->json(['message' => 'Data pickup dihapus.']);
    }

    private function save(Pickup $pickup, array $data): Pickup
    {
        // Simpan / perbarui data karyawan agar scan berikutnya langsung terisi namanya.
        $employee = Employee::updateOrCreate(
            ['badge_number' => $data['badge_number']],
            ['name' => $data['name']],
        );

        $scanIds = $data['scan_ids'] ?? [];
        unset($data['scan_ids']);

        $pickup->fill($data + ['employee_id' => $employee->id]);
        $pickup->save();

        if ($scanIds) {
            BarcodeScan::whereIn('id', $scanIds)
                ->whereNull('pickup_id')
                ->update(['pickup_id' => $pickup->id]);
        }

        return $pickup->refresh();
    }

    private function filtered(Request $request): Builder
    {
        return Pickup::query()
            ->when($request->filled('search'), function (Builder $q) use ($request) {
                $term = '%'.mb_strtolower(trim($request->input('search'))).'%';
                $q->where(fn (Builder $w) => $w
                    ->where('badge_number', 'like', $term)
                    ->orWhereRaw('LOWER(name) LIKE ?', [$term]));
            })
            ->when($request->filled('date_from'), fn (Builder $q) => $q->whereDate('pickup_date', '>=', $request->input('date_from')))
            ->when($request->filled('date_to'), fn (Builder $q) => $q->whereDate('pickup_date', '<=', $request->input('date_to')))
            ->when($request->filled('schedule'), fn (Builder $q) => $q->where('schedule', $request->input('schedule')))
            ->when($request->filled('group_code'), fn (Builder $q) => $q->where('group_code', $request->input('group_code')));
    }
}
