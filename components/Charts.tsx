"use client";

import { useState } from "react";
import { fmtDate } from "@/lib/format";
import type { Counts, DateCount, GroupCount } from "@/lib/types";

/* Morning = oranye, Night = biru. Warna hanya untuk tanda; teks tetap warna teks. */
const MORNING = "var(--color-morning)";
const NIGHT = "var(--color-night)";

export function StatCard({ label, value, hint, swatch }: { label: string; value: number; hint?: string; swatch?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
        {swatch && <span className="h-2.5 w-2.5 rounded-full" style={{ background: swatch }} aria-hidden />}
        {label}
      </p>
      <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{value.toLocaleString("id-ID")}</p>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
    </div>
  );
}

export function Legend() {
  return (
    <div className="flex items-center gap-4 text-sm text-slate-600">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: MORNING }} aria-hidden /> Morning
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: NIGHT }} aria-hidden /> Night
      </span>
    </div>
  );
}

function Tooltip({ title, c }: { title: string; c: Counts }) {
  return (
    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 w-36 -translate-x-1/2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-slate-800">{title}</p>
      <p className="flex justify-between text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm" style={{ background: MORNING }} />
          Morning
        </span>
        <span className="tabular-nums">{c.morning}</span>
      </p>
      <p className="flex justify-between text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm" style={{ background: NIGHT }} />
          Night
        </span>
        <span className="tabular-nums">{c.night}</span>
      </p>
      <p className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-semibold text-slate-800">
        <span>Total</span>
        <span className="tabular-nums">{c.total}</span>
      </p>
    </div>
  );
}

/** Kolom bertumpuk Morning/Night per tanggal. */
export function DateBars({ data }: { data: DateCount[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => d.total));

  if (!data.length) return <p className="py-16 text-center text-sm text-slate-400">Belum ada data.</p>;

  return (
    <div>
      <div className="flex h-56 items-end gap-2 border-b border-slate-200">
        {data.map((d) => (
          <div
            key={d.date}
            className="relative flex h-full flex-1 cursor-default flex-col items-center justify-end"
            onMouseEnter={() => setHover(d.date)}
            onMouseLeave={() => setHover(null)}
          >
            {hover === d.date && <Tooltip title={fmtDate(d.date)} c={d} />}
            <span className="mb-1 text-xs tabular-nums text-slate-500">{d.total}</span>
            <div className="flex w-full max-w-10 flex-col gap-[2px]" style={{ height: `${(d.total / max) * 85}%` }}>
              {d.night > 0 && (
                <div className="rounded-t-[4px]" style={{ flex: d.night, background: NIGHT, opacity: hover && hover !== d.date ? 0.5 : 1 }} />
              )}
              {d.morning > 0 && (
                <div
                  className={d.night > 0 ? "" : "rounded-t-[4px]"}
                  style={{ flex: d.morning, background: MORNING, opacity: hover && hover !== d.date ? 0.5 : 1 }}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2">
        {data.map((d) => (
          <span key={d.date} className="flex-1 text-center text-[0.6875rem] text-slate-500">
            {fmtDate(d.date).slice(0, 5)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Batang horizontal bertumpuk Morning/Night per group. */
export function GroupBars({ data }: { data: GroupCount[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => d.total));

  return (
    <div className="space-y-4">
      {data.map((g) => (
        <div
          key={g.group_code}
          className="relative flex items-center gap-3"
          onMouseEnter={() => setHover(g.group_code)}
          onMouseLeave={() => setHover(null)}
        >
          <span className="w-16 text-sm font-semibold text-slate-700">Group {g.group_code}</span>
          <div className="relative h-7 flex-1">
            {hover === g.group_code && <Tooltip title={`Group ${g.group_code}`} c={g} />}
            <div className="flex h-full gap-[2px]" style={{ width: `${(g.total / max) * 100}%` }}>
              {g.morning > 0 && <div className={g.night > 0 ? "" : "rounded-r-[4px]"} style={{ flex: g.morning, background: MORNING }} />}
              {g.night > 0 && (
                <div className="rounded-r-[4px]" style={{ flex: g.night, background: NIGHT }} />
              )}
            </div>
          </div>
          <span className="w-10 text-right text-sm font-semibold tabular-nums text-slate-800">{g.total}</span>
        </div>
      ))}
    </div>
  );
}
