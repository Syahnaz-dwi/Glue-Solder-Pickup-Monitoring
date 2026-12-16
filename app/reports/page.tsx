"use client";

import { useEffect, useState } from "react";
import Card from "@/components/Card";
import { DateBars, GroupBars, Legend, StatCard } from "@/components/Charts";
import PageHeader from "@/components/PageHeader";
import { api } from "@/lib/api";
import { exportReport } from "@/lib/exportXlsx";
import { fillDates, fmtDate, toYmd } from "@/lib/format";
import type { Counts, ReportData } from "@/lib/types";

function monthRange(): { from: string; to: string } {
  const now = new Date();
  return { from: toYmd(new Date(now.getFullYear(), now.getMonth(), 1)), to: toYmd(now) };
}

function CountsTable({ head, rows }: { head: string; rows: (Counts & { label: string })[] }) {
  const th = "border-b border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500";
  const td = "border-b border-slate-100 px-3 py-2 text-sm tabular-nums text-slate-800";
  const sum = rows.reduce((a, r) => ({ morning: a.morning + r.morning, night: a.night + r.night, total: a.total + r.total }), { morning: 0, night: 0, total: 0 });

  return (
    <table className="w-full border-collapse">
      <thead className="bg-slate-50">
        <tr>
          <th className={`${th} text-left`}>{head}</th>
          <th className={`${th} text-right`}>Morning</th>
          <th className={`${th} text-right`}>Night</th>
          <th className={`${th} text-right`}>Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={4} className="px-3 py-8 text-center text-sm text-slate-400">
              Tidak ada data pada periode ini.
            </td>
          </tr>
        )}
        {rows.map((r) => (
          <tr key={r.label} className="hover:bg-slate-50">
            <td className={td}>{r.label}</td>
            <td className={`${td} text-right`}>{r.morning}</td>
            <td className={`${td} text-right`}>{r.night}</td>
            <td className={`${td} text-right font-semibold`}>{r.total}</td>
          </tr>
        ))}
      </tbody>
      {rows.length > 0 && (
        <tfoot>
          <tr className="bg-slate-50 font-semibold">
            <td className="px-3 py-2 text-sm text-slate-800">Total</td>
            <td className="px-3 py-2 text-right text-sm tabular-nums">{sum.morning}</td>
            <td className="px-3 py-2 text-right text-sm tabular-nums">{sum.night}</td>
            <td className="px-3 py-2 text-right text-sm tabular-nums">{sum.total}</td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}

export default function ReportsPage() {
  const [range, setRange] = useState(monthRange);
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!range.from || !range.to || range.to < range.from) return;
    api<ReportData>("/reports", { query: { date_from: range.from, date_to: range.to } })
      .then((r) => (setData(r), setError("")))
      .catch((e: Error) => setError(e.message));
  }, [range]);

  const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <>
      <PageHeader title="Reports" subtitle="Rekap penggunaan Glue/Solder berdasarkan periode">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Dari
          <input type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className={input} />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Sampai
          <input type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className={input} />
        </label>
        <button
          disabled={!data?.totals.total}
          onClick={() =>
            data &&
            exportReport(data.by_date, data.by_group, data.date_from, data.date_to, `rekap-glue-solder_${data.date_from}_${data.date_to}.xlsx`).catch((e: Error) =>
              setError(`Export gagal: ${e.message}`),
            )
          }
          className="rounded-md border border-emerald-600 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
        >
          Export Excel
        </button>
      </PageHeader>

      {error && <p className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</p>}

      {data && (
        <div className="space-y-6">
          <p className="text-sm text-slate-500">
            Periode {fmtDate(data.date_from)} – {fmtDate(data.date_to)}
          </p>
          <div className="grid grid-cols-3 gap-5">
            <StatCard label="Total Pickup" value={data.totals.total} />
            <StatCard label="Morning" value={data.totals.morning} swatch="var(--color-morning)" />
            <StatCard label="Night" value={data.totals.night} swatch="var(--color-night)" />
          </div>

          <Card title="Penggunaan per Tanggal" action={<Legend />}>
            <DateBars
              data={
                // Rentang pendek: tampilkan semua hari; rentang panjang: hanya hari yang ada data.
                (new Date(data.date_to).getTime() - new Date(data.date_from).getTime()) / 86400000 <= 45
                  ? fillDates(data.by_date, data.date_from, data.date_to)
                  : data.by_date
              }
            />
          </Card>

          <div className="grid grid-cols-2 gap-5">
            <Card title="Tabel per Tanggal">
              <CountsTable head="Date" rows={data.by_date.map((d) => ({ ...d, label: fmtDate(d.date) }))} />
            </Card>
            <div className="space-y-5">
              <Card title="Rekap per Group" action={<Legend />}>
                <GroupBars data={data.by_group} />
              </Card>
              <Card title="Tabel per Group">
                <CountsTable head="Group" rows={data.by_group.map((g) => ({ ...g, label: g.group_code }))} />
              </Card>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
