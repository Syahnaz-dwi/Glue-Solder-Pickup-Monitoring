"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { exportPickups } from "@/lib/exportXlsx";
import { fmtDate } from "@/lib/format";
import { readPickupFile, type ImportRow } from "@/lib/importXlsx";

type Status = "valid" | "imported" | "duplicate" | "invalid";

interface ResultRow {
  index: number;
  row: number | null;
  status: Status;
  errors: string[];
  input: ImportRow;
}

interface ImportResult {
  summary: { total: number; valid: number; imported: number; duplicate: number; invalid: number };
  rows: ResultRow[];
}

const STATUS: Record<Status, { label: string; cls: string }> = {
  valid: { label: "Siap diimport", cls: "bg-emerald-50 text-emerald-800" },
  imported: { label: "Diimport", cls: "bg-emerald-100 text-emerald-900" },
  duplicate: { label: "Sudah ada", cls: "bg-slate-100 text-slate-600" },
  invalid: { label: "Error", cls: "bg-red-50 text-red-800" },
};

export async function downloadTemplate() {
  await exportPickups([], "template-import-glue-solder-pickup.xlsx");
}

export default function ImportDialog({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [onlyProblems, setOnlyProblems] = useState(false);

  const send = (data: ImportRow[], dryRun: boolean) =>
    api<ImportResult>("/pickups/import", { method: "POST", body: { rows: data, dry_run: dryRun } });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setDone(false);
    setError("");
    setBusy(true);
    try {
      const parsed = await readPickupFile(file);
      setRows(parsed);
      setResult(await send(parsed, true)); // pratinjau, belum disimpan
    } catch (e) {
      setRows([]);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onImport = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await send(rows, false);
      setResult(res);
      setDone(true);
      onImported();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const s = result?.summary;
  const shown = (result?.rows ?? []).filter((r) => !onlyProblems || r.status === "invalid" || r.status === "duplicate");
  const td = "border-b border-slate-100 px-2.5 py-1.5 text-sm whitespace-nowrap";
  const th = "border-b border-slate-200 px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-8" role="dialog" aria-modal="true">
      <div className="w-full max-w-6xl rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Import Excel</h2>
          <button onClick={onClose} className="rounded px-2 text-2xl leading-none text-slate-400 hover:text-slate-700" aria-label="Tutup">
            ×
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <div className="flex flex-wrap items-center gap-3">
            <label className={`cursor-pointer rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 ${busy ? "pointer-events-none opacity-60" : ""}`}>
              Pilih File Excel
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                onChange={(e) => {
                  void onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <span className="text-sm text-slate-600">{fileName || "Belum ada file dipilih (.xlsx)"}</span>
            <button onClick={() => void downloadTemplate()} className="ml-auto text-sm font-medium text-blue-700 hover:underline">
              Download Template
            </button>
          </div>

          <p className="text-sm text-slate-500">
            Format sama dengan buku pencatatan / hasil Export Excel. Change Time memakai tanggal dari kolom Date; untuk Night, jam 00:00–06:59 dihitung hari
            berikutnya. Data yang sudah ada di sistem otomatis dilewati.
          </p>

          {busy && <p className="text-sm text-slate-500">Memproses...</p>}
          {error && <p className="rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</p>}

          {s && (
            <>
              <div
                className={`rounded-md border px-4 py-3 text-sm ${done ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-blue-200 bg-blue-50 text-blue-900"}`}
              >
                {done ? (
                  <b>{s.imported} data berhasil diimport.</b>
                ) : (
                  <b>Pratinjau: {s.valid} dari {s.total} baris siap diimport.</b>
                )}
                {s.duplicate > 0 && <span> · {s.duplicate} sudah ada (dilewati)</span>}
                {s.invalid > 0 && <span className="text-red-700"> · {s.invalid} baris error (tidak diimport)</span>}
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} className="h-4 w-4" />
                  Tampilkan hanya baris error / sudah ada
                </label>
              </div>

              <div className="max-h-[50vh] overflow-auto rounded-md border border-slate-200">
                <table className="w-full border-collapse">
                  <thead className="sticky top-0 bg-slate-50">
                    <tr>
                      <th className={th}>Baris</th>
                      <th className={th}>Status</th>
                      <th className={th}>Badge</th>
                      <th className={th}>Name</th>
                      <th className={th}>Date</th>
                      <th className={th}>Sched.</th>
                      <th className={th}>MC</th>
                      <th className={th}>Grp</th>
                      <th className={th}>Device</th>
                      <th className={th}>Change</th>
                      <th className={th}>Expired</th>
                      <th className={th}>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.index} className={r.status === "invalid" ? "bg-red-50/40" : ""}>
                        <td className={`${td} tabular-nums text-slate-500`}>{r.row}</td>
                        <td className={td}>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                        </td>
                        <td className={`${td} font-mono`}>{r.input.badge_number}</td>
                        <td className={td}>{r.input.name}</td>
                        <td className={`${td} tabular-nums`}>{/^\d{4}-/.test(r.input.pickup_date) ? fmtDate(r.input.pickup_date) : r.input.pickup_date}</td>
                        <td className={td}>{r.input.schedule === "morning" ? "MRNG" : r.input.schedule === "night" ? "NGHT" : r.input.schedule}</td>
                        <td className={td}>{r.input.mc}</td>
                        <td className={td}>{r.input.group_code}</td>
                        <td className={`${td} font-mono`}>{r.input.device_running}</td>
                        <td className={`${td} tabular-nums`}>{r.input.change_clock}</td>
                        <td className={`${td} tabular-nums`}>
                          {r.input.expired_date ? fmtDate(r.input.expired_date) : ""} {r.input.expired_time}
                        </td>
                        <td className={`${td} whitespace-normal text-xs ${r.status === "invalid" ? "text-red-700" : "text-slate-500"}`}>{r.errors.join(" ")}</td>
                      </tr>
                    ))}
                    {shown.length === 0 && (
                      <tr>
                        <td colSpan={12} className="px-3 py-6 text-center text-sm text-slate-400">
                          Tidak ada baris error atau duplikat.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button onClick={onClose} className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            {done ? "Tutup" : "Batal"}
          </button>
          {!done && (
            <button
              onClick={() => void onImport()}
              disabled={busy || !s || s.valid === 0}
              className="rounded-md bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Import {s?.valid ?? 0} Data
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
