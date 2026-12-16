<?php

namespace App\Http\Controllers;

use App\Models\Pickup;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SummaryController extends Controller
{
    private const COUNTS = "COUNT(*) AS total, "
        ."SUM(CASE WHEN schedule = 'morning' THEN 1 ELSE 0 END) AS morning, "
        ."SUM(CASE WHEN schedule = 'night' THEN 1 ELSE 0 END) AS night";

    /** Dashboard: total keseluruhan, 14 hari terakhir, per group, data terbaru. */
    public function dashboard(): JsonResponse
    {
        $from = now()->subDays(13)->toDateString();

        return response()->json([
            'totals' => $this->totals(Pickup::query()),
            'today' => $this->totals(Pickup::whereDate('pickup_date', now()->toDateString())),
            'by_date' => $this->byDate(Pickup::whereDate('pickup_date', '>=', $from)),
            'by_group' => $this->byGroup(Pickup::query()),
            'latest' => Pickup::orderByDesc('id')->limit(10)->get(),
        ]);
    }

    /** Reports: rekap berdasarkan rentang tanggal. */
    public function reports(Request $request): JsonResponse
    {
        $data = $request->validate([
            'date_from' => ['required', 'date_format:Y-m-d'],
            'date_to' => ['required', 'date_format:Y-m-d', 'after_or_equal:date_from'],
        ]);

        $base = fn () => Pickup::whereDate('pickup_date', '>=', $data['date_from'])
            ->whereDate('pickup_date', '<=', $data['date_to']);

        return response()->json([
            'date_from' => $data['date_from'],
            'date_to' => $data['date_to'],
            'totals' => $this->totals($base()),
            'by_date' => $this->byDate($base()),
            'by_group' => $this->byGroup($base()),
        ]);
    }

    private function totals(Builder $query): array
    {
        $row = $query->selectRaw(self::COUNTS)->first();

        return [
            'total' => (int) ($row->total ?? 0),
            'morning' => (int) ($row->morning ?? 0),
            'night' => (int) ($row->night ?? 0),
        ];
    }

    private function byDate(Builder $query): array
    {
        return $query->selectRaw('pickup_date AS date, '.self::COUNTS)
            ->groupBy('pickup_date')
            ->orderBy('pickup_date')
            ->toBase()
            ->get()
            ->map(fn ($r) => [
                'date' => substr((string) $r->date, 0, 10),
                'total' => (int) $r->total,
                'morning' => (int) $r->morning,
                'night' => (int) $r->night,
            ])->all();
    }

    private function byGroup(Builder $query): array
    {
        $rows = $query->selectRaw('group_code, '.self::COUNTS)
            ->groupBy('group_code')
            ->toBase()
            ->get()
            ->keyBy('group_code');

        // Selalu tampilkan H, I, J walau belum ada data.
        return collect(Pickup::GROUPS)->map(fn ($g) => [
            'group_code' => $g,
            'total' => (int) ($rows[$g]->total ?? 0),
            'morning' => (int) ($rows[$g]->morning ?? 0),
            'night' => (int) ($rows[$g]->night ?? 0),
        ])->all();
    }
}
