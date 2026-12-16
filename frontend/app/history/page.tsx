"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import ImportDialog from "@/components/ImportDialog";
import PageHeader from "@/components/PageHeader";
import PickupForm from "@/components/PickupForm";
import PickupTable from "@/components/PickupTable";
import { api } from "@/lib/api";
import { exportPickups } from "@/lib/exportXlsx";
import { toYmd } from "@/lib/format";
import { GROUPS, type Paginated, type Pickup } from "@/lib/types";

interface Filters {
  search: string;
  date_from: string;
  date_to: string;
  schedule: string;
  group_code: string;
}

const EMPTY: Filters = { search: "", date_from: "", date_to: "", schedule: "", group_code: "" };
const PER_PAGE = 25;

export default function HistoryPage() {
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [search, setSearch] = useState(""); // kata kunci yang sudah diterapkan (debounce)
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Paginated<Pickup> | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Pickup | null>(null);
  const [reload, setReload] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  // Pencarian diterapkan 300 ms setelah berhenti mengetik.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(filters.search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [filters.search]);

  const query = { ...filters, search };

  const params = { search, date_from: filters.date_from, date_to: filters.date_to, schedule: filters.schedule, group_code: filters.group_code, page, per_page: PER_PAGE };
  const requestKey = JSON.stringify({ ...params, reload });
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    const { reload: _reload, ...q } = JSON.parse(requestKey); // eslint-disable-line @typescript-eslint/no-unused-vars
    api<Paginated<Pickup>>("/pickups", { query: q })
      .then((r) => {
        if (cancelled) return;
        setResult(r);
        setError("");
      })
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoadedKey(requestKey));
    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const set = (k: keyof Filters, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    if (k !== "search") setPage(1);
  };

  const onDelete = async (p: Pickup) => {
    if (!window.confirm(`Hapus data pickup ${p.name} (${p.badge_number}) - ${p.device_running}?`)) return;
    try {
      await api(`/pickups/${p.id}`, { method: "DELETE" });
      setReload((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onExport = async () => {
    setExporting(true);
    try {
      const r = await api<{ data: Pickup[] }>("/pickups", { query: { ...query, all: 1 } });
      // Urut lama → baru seperti buku pencatatan.
      const rows = [...r.data].sort((a, b) => a.pickup_date.localeCompare(b.pickup_date) || a.id - b.id);
      await exportPickups(rows, `glue-solder-pickup_${toYmd(new Date())}.xlsx`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const onSaved = useCallback(() => {
    setEditing(null);
    setReload((n) => n + 1);
  }, []);

  const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
  const hasFilter = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader title="Pickup History" subtitle="Seluruh data pencatatan Glue/Solder Pickup">
        <button
          onClick={() => setImporting(true)}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Import Excel
        </button>
        <button
          onClick={onExport}
          disabled={exporting || !result?.total}
          className="rounded-md border border-emerald-600 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
        >
          {exporting ? "Mengekspor..." : "Export Excel"}
        </button>
        <Link href="/new-pickup" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          + Tambah Data
        </Link>
      </PageHeader>

      <Card>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Cari Badge / Name
            <input value={filters.search} onChange={(e) => set("search", e.target.value)} placeholder="mis. 30225753 atau Risma" className={`${input} w-64`} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Dari tanggal
            <input type="date" value={filters.date_from} onChange={(e) => set("date_from", e.target.value)} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Sampai tanggal
            <input type="date" value={filters.date_to} min={filters.date_from || undefined} onChange={(e) => set("date_to", e.target.value)} className={input} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Schedule
            <select value={filters.schedule} onChange={(e) => set("schedule", e.target.value)} className={input}>
              <option value="">Semua</option>
              <option value="morning">Morning</option>
              <option value="night">Night</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Group
            <select value={filters.group_code} onChange={(e) => set("group_code", e.target.value)} className={input}>
              <option value="">Semua</option>
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          {hasFilter && (
            <button
              onClick={() => {
                setFilters(EMPTY);
                setPage(1);
              }}
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Reset filter
            </button>
          )}
        </div>

        {error && <p className="mb-3 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</p>}

        <div className={loading ? "opacity-60 transition" : "transition"}>
          <PickupTable rows={result?.data ?? []} startNumber={result?.from ?? 1} onEdit={setEditing} onDelete={onDelete} empty={loading ? "Memuat..." : "Tidak ada data."} />
        </div>

        {result && result.total > 0 && (
          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <span>
              Menampilkan {result.from}–{result.to} dari {result.total} data
            </span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40">
                ← Sebelumnya
              </button>
              <span className="px-2">
                Hal. {result.current_page} / {result.last_page}
              </span>
              <button disabled={page >= result.last_page} onClick={() => setPage((p) => p + 1)} className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40">
                Berikutnya →
              </button>
            </div>
          </div>
        )}
      </Card>

      {importing && <ImportDialog onClose={() => setImporting(false)} onImported={() => setReload((n) => n + 1)} />}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-8" role="dialog" aria-modal="true">
          <div className="w-full max-w-5xl rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Edit Pickup</h2>
              <button onClick={() => setEditing(null)} className="rounded px-2 text-2xl leading-none text-slate-400 hover:text-slate-700" aria-label="Tutup">
                ×
              </button>
            </div>
            <div className="px-6 pb-6 pt-2">
              <PickupForm key={editing.id} pickup={editing} onSaved={onSaved} onCancel={() => setEditing(null)} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
