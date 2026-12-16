import type { Schedule } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD" (waktu lokal). */
export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" → "DD/MM/YYYY" seperti di buku pencatatan. */
export function fmtDate(ymd: string | null | undefined): string {
  if (!ymd) return "";
  const [y, m, d] = ymd.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** "YYYY-MM-DD HH:mm" → "DD/MM/YYYY HH:mm". */
export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "";
  return `${fmtDate(value.slice(0, 10))} ${value.slice(11, 16)}`;
}

/** "HH:mm:ss" → "HH:mm". */
export function fmtTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : "";
}

/** Label singkat Reason To Change, mis. "1 · Alarm: No". */
export function reasonLabel(code: number | null | undefined, alarm: boolean | null | undefined): string {
  if (!code) return "";
  if (code !== 1 || alarm === null || alarm === undefined) return String(code);
  return `1 · Alarm: ${alarm ? "Yes" : "No"}`;
}

export function scheduleLabel(s: Schedule): string {
  return s === "morning" ? "Morning" : "Night";
}

/**
 * Shift otomatis: Morning 07:00–18:59, Night 19:00–06:59.
 * Tanggal shift Night setelah tengah malam (00:00–06:59) dihitung
 * sebagai tanggal hari sebelumnya (hari shift dimulai).
 */
export function currentShift(now = new Date()): { schedule: Schedule; date: string } {
  const h = now.getHours();
  if (h >= 7 && h < 19) return { schedule: "morning", date: toYmd(now) };
  const shiftDay = new Date(now);
  if (h < 7) shiftDay.setDate(shiftDay.getDate() - 1);
  return { schedule: "night", date: toYmd(shiftDay) };
}

/** Lengkapi hari tanpa pickup dengan nilai 0 agar sumbu waktu tidak melompat. */
export function fillDates<T extends { date: string; total: number; morning: number; night: number }>(
  rows: T[],
  from: string,
  to: string,
): { date: string; total: number; morning: number; night: number }[] {
  const map = new Map(rows.map((r) => [r.date, r]));
  const out = [];
  const d = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  while (d <= end) {
    const key = toYmd(d);
    const r = map.get(key);
    out.push({ date: key, total: r?.total ?? 0, morning: r?.morning ?? 0, night: r?.night ?? 0 });
    d.setDate(d.getDate() + 1);
  }
  return out;
}
