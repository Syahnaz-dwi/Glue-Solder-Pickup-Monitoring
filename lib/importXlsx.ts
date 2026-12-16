import type { CellValue, Worksheet } from "exceljs";

/** Satu baris hasil baca Excel, dikirim ke API untuk divalidasi. */
export interface ImportRow {
  row: number; // nomor baris di Excel
  badge_number: string;
  name: string;
  pickup_date: string; // Y-m-d (atau teks asli jika tidak terbaca)
  schedule: string; // morning | night | "" (kosong) | both
  mc: string;
  group_code: string;
  device_running: string;
  change_clock: string; // H:i
  expired_date: string;
  expired_time: string;
  // Halaman kanan buku (opsional). "multi" = lebih dari satu kolom diisi → ditolak server.
  material: string; // smart7 | solder | fujifilm | "" | multi
  material_value: string;
  serial_no: string;
  other: string;
  reason_code: string; // "1".."5" | "" | multi
  alarm_sensor: string; // yes | no | ""
  remarks: string;
  sign_opr: string;
  sign_tech: string;
  sign_upe: string;
}

type Col =
  | "no" | "badge" | "name" | "date" | "mrng" | "nght" | "mc" | "group" | "device" | "change" | "rdate" | "rtime"
  | "smart7" | "solder" | "fujifilm" | "serial" | "other"
  | "r1yes" | "r1no" | "r2" | "r3" | "r4" | "r5"
  | "remarks" | "opr" | "tech" | "upe";

const pad = (n: number) => String(n).padStart(2, "0");

/** Nilai sel ExcelJS → teks. */
function text(v: CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return text(v.result as CellValue);
    if ("text" in v) return String(v.text);
    if ("error" in v) return "";
  }
  return String(v).trim();
}

/** Nilai mentah sel (hasil rumus jika berupa rumus). */
function raw(v: CellValue): CellValue {
  if (v && typeof v === "object" && !(v instanceof Date) && "result" in v) return v.result as CellValue;
  return v;
}

/** Sel tanggal → "Y-m-d". Mendukung tanggal Excel, angka seri, DD/MM/YYYY, YYYY-MM-DD. */
function toDate(v: CellValue): string {
  const r = raw(v);
  if (r instanceof Date) return `${r.getUTCFullYear()}-${pad(r.getUTCMonth() + 1)}-${pad(r.getUTCDate())}`;
  if (typeof r === "number" && r > 59) {
    const d = new Date(Math.round((r - 25569) * 86400000));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = text(v);
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  return s;
}

/** Sel jam → "H:i". Mendukung waktu Excel, pecahan hari, "07:20", "7.20". */
function toTime(v: CellValue): string {
  const r = raw(v);
  let minutes: number | null = null;
  if (r instanceof Date) {
    minutes = Math.round((r.getUTCHours() * 3600 + r.getUTCMinutes() * 60 + r.getUTCSeconds() + r.getUTCMilliseconds() / 1000) / 60);
  } else if (typeof r === "number" && r >= 0) {
    minutes = Math.round((r % 1) * 1440);
  }
  if (minutes !== null) {
    minutes %= 1440;
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
  }
  const s = text(v);
  const m = s.match(/^(\d{1,2})[:.](\d{2})/);
  return m ? `${pad(+m[1])}:${m[2]}` : s;
}

function classify(header: string, dateCount: number): Col | null {
  const h = header.toLowerCase().replace(/\s+/g, " ").trim();
  // "Reason To Change" mengandung kata "change": periksa lebih dulu.
  if (h.includes("reason")) {
    if (/\byes\b/.test(h)) return "r1yes";
    if (/\bno\b/.test(h)) return "r1no";
    const m = h.match(/\b([2-5])$/);
    return m ? (`r${m[1]}` as Col) : null;
  }
  if (/^smart ?7$/.test(h)) return "smart7";
  if (/^solder$/.test(h)) return "solder";
  if (/^fuji ?film$/.test(h)) return "fujifilm";
  if (h.includes("serial")) return "serial";
  if (h === "other") return "other";
  if (h.includes("remark")) return "remarks";
  if (/\bopr\b/.test(h)) return "opr";
  if (/\btech\b/.test(h)) return "tech";
  if (/\bupe\b/.test(h)) return "upe";
  if (h.includes("expired")) return h.includes("time") ? "rtime" : "rdate";
  if (/\bmrng\b|\bmorning\b/.test(h)) return "mrng";
  if (/\bnght\b|\bnight\b/.test(h)) return "nght";
  if (h.includes("badge")) return "badge";
  if (h.includes("name")) return "name";
  if (h.includes("change")) return "change";
  if (h.includes("device")) return "device";
  if (h.includes("group")) return "group";
  if (/\bmc\b/.test(h)) return "mc";
  if (h.includes("date")) return dateCount === 0 ? "date" : "rdate";
  if (h.includes("time")) return "rtime";
  if (/^no\.?$/.test(h.trim())) return "no";
  return null;
}

const REQUIRED: [Col, string][] = [
  ["badge", "Badge Number"],
  ["name", "Name"],
  ["date", "Date"],
  ["mrng", "MRNG"],
  ["nght", "NGHT"],
  ["mc", "MC"],
  ["group", "Group"],
  ["device", "Device Running"],
  ["change", "Change Time"],
];

function readSheet(ws: Worksheet): ImportRow[] | null {
  // 1. Cari baris header (berisi "Badge").
  let headerRow = 0;
  for (let r = 1; r <= Math.min(ws.rowCount, 30) && !headerRow; r++) {
    ws.getRow(r).eachCell((c) => {
      if (/badge/i.test(text(c.value))) headerRow = r;
    });
  }
  if (!headerRow) return null;

  // 2. Header bisa 1–3 baris (MRNG/NGHT di baris bawah). Data mulai di baris
  //    pertama yang kolom Badge-nya berisi angka.
  const lastCol = Math.max(ws.columnCount, 12);
  let badgeCol = 0;
  ws.getRow(headerRow).eachCell((c, col) => {
    if (/badge/i.test(text(c.value))) badgeCol = col;
  });
  let dataStart = headerRow + 1;
  while (dataStart <= headerRow + 3 && !/\d/.test(text(ws.getRow(dataStart).getCell(badgeCol).value))) dataStart++;

  // 3. Kenali kolom dari gabungan teks header (sel gabungan ikut terbaca).
  const cols = new Map<Col, number>();
  let dateCount = 0;
  for (let c = 1; c <= lastCol; c++) {
    const parts = new Set<string>();
    for (let r = headerRow; r < dataStart; r++) parts.add(text(ws.getRow(r).getCell(c).value));
    const header = [...parts].join(" ").trim();
    if (!header) continue;
    // Untuk kolom jadwal, pakai teks baris paling bawah (MRNG / NGHT).
    const bottom = text(ws.getRow(dataStart - 1).getCell(c).value);
    const kind = classify(/mrng|nght|morning|night/i.test(bottom) ? bottom : header, dateCount);
    if (!kind || cols.has(kind)) continue;
    if (kind === "date") dateCount++;
    cols.set(kind, c);
  }

  const missing = REQUIRED.filter(([k]) => !cols.has(k)).map(([, label]) => label);
  if (missing.length) throw new Error(`Kolom tidak ditemukan di file: ${missing.join(", ")}. Gunakan format template.`);

  // 4. Baca baris data sampai bertemu 5 baris kosong berturut-turut.
  const get = (r: number, k: Col): CellValue => (cols.has(k) ? ws.getRow(r).getCell(cols.get(k)!).value : null);
  const rows: ImportRow[] = [];
  let blank = 0;
  for (let r = dataStart; r <= ws.rowCount && blank < 5; r++) {
    const badge = text(get(r, "badge"));
    const name = text(get(r, "name"));
    const device = text(get(r, "device"));
    if (!badge && !name && !device) {
      blank++;
      continue;
    }
    blank = 0;

    const mrng = text(get(r, "mrng")) !== "";
    const nght = text(get(r, "nght")) !== "";

    // SMART 7 / SOLDER / FUJI FILM: kolom yang berisi nilai menentukan jenisnya.
    const materials = (["smart7", "solder", "fujifilm"] as const).filter((k) => text(get(r, k)) !== "");
    // Reason To Change: kolom yang dicentang (1 Yes / 1 No / 2–5).
    const reasons = (["r1yes", "r1no", "r2", "r3", "r4", "r5"] as const).filter((k) => text(get(r, k)) !== "");
    const reason = reasons.length > 1 ? "multi" : (reasons[0] ?? "");

    rows.push({
      row: r,
      badge_number: badge.replace(/\.0$/, ""),
      name,
      pickup_date: toDate(get(r, "date")),
      schedule: mrng && nght ? "both" : mrng ? "morning" : nght ? "night" : "",
      mc: text(get(r, "mc")),
      group_code: text(get(r, "group")),
      device_running: device,
      change_clock: toTime(get(r, "change")),
      expired_date: toDate(get(r, "rdate")),
      expired_time: toTime(get(r, "rtime")),
      material: materials.length > 1 ? "multi" : (materials[0] ?? ""),
      material_value: materials.length === 1 ? text(get(r, materials[0])) : "",
      serial_no: text(get(r, "serial")).replace(/\.0$/, ""),
      other: text(get(r, "other")),
      reason_code: reason === "multi" ? "multi" : reason.startsWith("r1") ? "1" : reason.slice(1),
      alarm_sensor: reason === "r1yes" ? "yes" : reason === "r1no" ? "no" : "",
      remarks: text(get(r, "remarks")),
      sign_opr: text(get(r, "opr")),
      sign_tech: text(get(r, "tech")),
      sign_upe: text(get(r, "upe")),
    });
  }
  return rows;
}

/** Baca file Excel (format buku pencatatan / template export). */
export async function readPickupFile(file: File): Promise<ImportRow[]> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new Error("File tidak bisa dibaca. Pastikan formatnya .xlsx (Excel 2007 ke atas).");
  }

  for (const ws of wb.worksheets) {
    const rows = readSheet(ws);
    if (rows) {
      if (!rows.length) throw new Error(`Sheet "${ws.name}" tidak berisi data.`);
      return rows;
    }
  }
  throw new Error('Header "Badge Number" tidak ditemukan. Gunakan format template.');
}
