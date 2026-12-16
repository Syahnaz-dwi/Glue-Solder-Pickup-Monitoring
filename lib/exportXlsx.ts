import type { Borders, Cell, Fill, Font, Workbook, Worksheet } from "exceljs";
import { fmtDate } from "./format";
import type { DateCount, GroupCount, Pickup } from "./types";

/* ---------- Gaya sel (meniru buku pencatatan) ---------- */

const FONT = "Arial";
const THIN: Partial<Borders> = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};
const HEADER_FILL: Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
const HEADER_FONT: Partial<Font> = { name: FONT, size: 12, bold: true };
const BODY_FONT: Partial<Font> = { name: FONT, size: 12 };

async function newWorkbook(): Promise<Workbook> {
  // Dimuat saat tombol export diklik agar halaman tetap ringan.
  const ExcelJS = (await import("exceljs")).default;
  return new ExcelJS.Workbook();
}

async function download(wb: Workbook, filename: string) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function headerCell(cell: Cell, value: string | number) {
  cell.value = value;
  cell.font = HEADER_FONT;
  cell.fill = HEADER_FILL;
  cell.border = THIN;
  cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
}

function bodyCell(cell: Cell, value: Cell["value"], numFmt?: string) {
  cell.value = value;
  cell.font = BODY_FONT;
  cell.border = THIN;
  cell.alignment = { horizontal: "center", vertical: "middle" };
  if (numFmt) cell.numFmt = numFmt;
}

/** "YYYY-MM-DD" → tanggal Excel (tanpa pergeseran zona waktu). */
function excelDate(ymd: string | null | undefined): Date | null {
  if (!ymd) return null;
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** "HH:mm[:ss]" → pecahan hari untuk sel waktu Excel. */
function excelTime(hm: string | null | undefined): number | null {
  if (!hm) return null;
  const [h, m] = hm.split(":").map(Number);
  return (h * 60 + m) / 1440;
}

/* ---------- Export Pickup History: template buku pencatatan ---------- */

const LAST_COL = 27; // A … AA

/**
 * Tata letak (halaman kiri + kanan buku dalam satu baris):
 *  Baris 1   : judul "Glue/Solder Pickup"
 *  Baris 3–5 : header abu-abu bertingkat seperti di buku
 *  Baris 6+  : data
 *
 *  A No. | B Badge | C Name | D Date | E–F MRNG/NGHT | G MC | H Group | I Device Running
 *  J Change Time | K–L Expired Date/Time | M SMART 7 | N SOLDER | O FUJI FILM | P Serial No.
 *  Q Other | R–W Reason To Change (1 Yes/No, 2, 3, 4, 5) | X Remarks | Y–AA Sign OPR/TECH/UPE
 */
export async function exportPickups(pickups: Pickup[], filename: string) {
  const wb = await newWorkbook();
  const ws: Worksheet = wb.addWorksheet("Glue Solder Pickup", {
    views: [{ state: "frozen", ySplit: 5 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });

  ws.columns = [
    { width: 8 }, // No.
    { width: 18 }, // Badge Number
    { width: 18 }, // Name
    { width: 16 }, // Date
    { width: 10 }, // MRNG
    { width: 10 }, // NGHT
    { width: 18 }, // MC
    { width: 10 }, // Group
    { width: 21 }, // Device Running
    { width: 14 }, // Change Time
    { width: 15 }, // Expired Date
    { width: 10 }, // Expired Time
    { width: 11 }, // SMART 7
    { width: 11 }, // SOLDER
    { width: 11 }, // FUJI FILM
    { width: 14 }, // Serial No.
    { width: 14 }, // Other
    { width: 7 }, // 1 Yes
    { width: 7 }, // 1 No
    { width: 6 }, // 2
    { width: 6 }, // 3
    { width: 6 }, // 4
    { width: 6 }, // 5
    { width: 20 }, // Remarks
    { width: 12 }, // OPR
    { width: 12 }, // TECH
    { width: 12 }, // UPE
  ];

  // Judul
  const title = ws.getCell("A1");
  title.value = "Glue/Solder Pickup";
  title.font = { name: FONT, size: 18, bold: true };
  ws.getRow(1).height = 30;

  // Latar & garis seluruh area header (termasuk sel di dalam gabungan)
  for (let r = 3; r <= 5; r++) {
    ws.getRow(r).height = 22;
    for (let c = 1; c <= LAST_COL; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.border = THIN;
      cell.fill = HEADER_FILL;
    }
  }

  // Kolom yang menempati 3 baris header
  const tall: [string, string][] = [
    ["A", "No."],
    ["B", "Badge Number"],
    ["C", "Name"],
    ["D", "Date"],
    ["G", "MC\n(DAC/DAG/CB)"],
    ["H", "Group"],
    ["I", "Device Running"],
    ["J", "Change Time"],
    ["M", "SMART 7"],
    ["N", "SOLDER"],
    ["O", "FUJI FILM"],
    ["P", "Serial No."],
    ["Q", "Other"],
    ["X", "Remarks"],
  ];
  for (const [col, label] of tall) {
    ws.mergeCells(`${col}3:${col}5`);
    headerCell(ws.getCell(`${col}3`), label);
  }

  // Header bertingkat: judul grup di baris 3, sub-kolom di baris 4–5
  const group = (range: string, label: string) => {
    ws.mergeCells(range);
    headerCell(ws.getCell(range.split(":")[0]), label);
  };

  // Schedule: judul 2 baris + MRNG / NGHT
  group("E3:F4", "Glue/Solder Pickup\nSchedule From Cabinet");
  headerCell(ws.getCell("E5"), "MRNG");
  headerCell(ws.getCell("F5"), "NGHT");

  // Expired
  group("K3:L3", "Expired");
  group("K4:K5", "Date");
  group("L4:L5", "Time");

  // Reason To Change
  group("R3:W3", "Reason To Change");
  group("R4:S4", "1 (Alarm Sensor)");
  headerCell(ws.getCell("R5"), "Yes");
  headerCell(ws.getCell("S5"), "No");
  ["T", "U", "V", "W"].forEach((col, i) => group(`${col}4:${col}5`, String(i + 2)));

  // Sign
  group("Y3:AA3", "Sign");
  group("Y4:Y5", "OPR");
  group("Z4:Z5", "TECH");
  group("AA4:AA5", "UPE");

  // Catatan alasan seperti di pojok buku
  const note = ws.getCell("R1");
  note.value =
    "Note Reason to change: 1. Glue Empty (follow sensor)  2. Glue Expired  3. Glue Problem (bubble, etc)  4. Change Device  5. Other";
  note.font = { name: FONT, size: 9, italic: true };

  const tick = (on: boolean) => (on ? "✓" : "");
  const numOrText = (v: string | null) => (v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : v || "");

  // Data
  pickups.forEach((p, i) => {
    const row = ws.getRow(6 + i);
    row.height = 22;
    bodyCell(row.getCell(1), i + 1);
    bodyCell(row.getCell(2), p.badge_number, "@"); // teks, seperti di buku
    bodyCell(row.getCell(3), p.name);
    bodyCell(row.getCell(4), excelDate(p.pickup_date), "dd/mm/yyyy");
    bodyCell(row.getCell(5), tick(p.schedule === "morning"));
    bodyCell(row.getCell(6), tick(p.schedule === "night"));
    bodyCell(row.getCell(7), p.mc);
    bodyCell(row.getCell(8), p.group_code);
    bodyCell(row.getCell(9), p.device_running);
    bodyCell(row.getCell(10), excelTime(p.change_time.slice(11, 16)), "hh:mm");
    bodyCell(row.getCell(11), excelDate(p.expired_date), "dd/mm/yyyy");
    bodyCell(row.getCell(12), excelTime(p.expired_time), "hh:mm");
    bodyCell(row.getCell(13), p.material === "smart7" ? numOrText(p.material_value) : "");
    bodyCell(row.getCell(14), p.material === "solder" ? numOrText(p.material_value) : "");
    bodyCell(row.getCell(15), p.material === "fujifilm" ? numOrText(p.material_value) : "");
    bodyCell(row.getCell(16), p.serial_no ?? "", "@");
    bodyCell(row.getCell(17), p.other ?? "");
    bodyCell(row.getCell(18), tick(p.reason_code === 1 && p.alarm_sensor === true));
    bodyCell(row.getCell(19), tick(p.reason_code === 1 && p.alarm_sensor === false));
    [2, 3, 4, 5].forEach((code, k) => bodyCell(row.getCell(20 + k), tick(p.reason_code === code)));
    bodyCell(row.getCell(24), p.remarks ?? "");
    bodyCell(row.getCell(25), p.sign_opr ?? "");
    bodyCell(row.getCell(26), p.sign_tech ?? "");
    bodyCell(row.getCell(27), p.sign_upe ?? "");
  });

  await download(wb, filename);
}

/* ---------- Export Reports: rekap per tanggal & per group ---------- */

type Counts = { morning: number; night: number; total: number };

function summarySheet(wb: Workbook, name: string, title: string, head: string, rows: { label: string | Date | null; c: Counts }[], labelFmt?: string) {
  const ws = wb.addWorksheet(name);
  ws.columns = [{ width: 16 }, { width: 14 }, { width: 14 }, { width: 14 }];

  const t = ws.getCell("A1");
  t.value = title;
  t.font = { name: FONT, size: 16, bold: true };
  ws.getRow(1).height = 26;

  [head, "Morning", "Night", "Total"].forEach((h, i) => headerCell(ws.getRow(3).getCell(i + 1), h));
  ws.getRow(3).height = 22;

  rows.forEach(({ label, c }, i) => {
    const row = ws.getRow(4 + i);
    row.height = 20;
    bodyCell(row.getCell(1), label, labelFmt);
    bodyCell(row.getCell(2), c.morning);
    bodyCell(row.getCell(3), c.night);
    bodyCell(row.getCell(4), c.total);
  });

  const sum = rows.reduce(
    (a, { c }) => ({ morning: a.morning + c.morning, night: a.night + c.night, total: a.total + c.total }),
    { morning: 0, night: 0, total: 0 },
  );
  const totalRow = ws.getRow(4 + rows.length);
  totalRow.height = 22;
  ["Total", sum.morning, sum.night, sum.total].forEach((v, i) => headerCell(totalRow.getCell(i + 1), v));
}

export async function exportReport(byDate: DateCount[], byGroup: GroupCount[], dateFrom: string, dateTo: string, filename: string) {
  const wb = await newWorkbook();
  const period = `${fmtDate(dateFrom)} – ${fmtDate(dateTo)}`;

  summarySheet(
    wb,
    "Rekap per Tanggal",
    `Rekap Glue/Solder Pickup per Tanggal (${period})`,
    "Date",
    byDate.map((d) => ({ label: excelDate(d.date), c: d })),
    "dd/mm/yyyy",
  );
  summarySheet(
    wb,
    "Rekap per Group",
    `Rekap Glue/Solder Pickup per Group (${period})`,
    "Group",
    byGroup.map((g) => ({ label: g.group_code, c: g })),
  );

  await download(wb, filename);
}
