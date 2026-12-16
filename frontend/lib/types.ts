export type Schedule = "morning" | "night";
export type GroupCode = "H" | "I" | "J";

export const GROUPS: GroupCode[] = ["H", "I", "J"];

/** Kolom jenis di halaman kanan buku. */
export type Material = "smart7" | "solder" | "fujifilm";
export const MATERIALS: { value: Material; label: string }[] = [
  { value: "smart7", label: "SMART 7" },
  { value: "solder", label: "SOLDER" },
  { value: "fujifilm", label: "FUJI FILM" },
];

/** Catatan "Reason to change" di buku. */
export const REASONS: { code: number; label: string }[] = [
  { code: 1, label: "Glue Empty (follow sensor)" },
  { code: 2, label: "Glue Expired" },
  { code: 3, label: "Glue Problem (bubble, etc)" },
  { code: 4, label: "Change Device" },
  { code: 5, label: "Other" },
];

export interface Pickup {
  id: number;
  employee_id: number | null;
  badge_number: string;
  name: string;
  pickup_date: string; // Y-m-d
  schedule: Schedule;
  mc: string;
  group_code: GroupCode;
  device_running: string;
  change_time: string; // Y-m-d H:i
  expired_date: string | null; // Y-m-d
  expired_time: string | null; // H:i:s
  material: Material | null;
  material_value: string | null;
  serial_no: string | null;
  other: string | null;
  reason_code: number | null;
  alarm_sensor: boolean | null;
  remarks: string | null;
  sign_opr: string | null;
  sign_tech: string | null;
  sign_upe: string | null;
  created_at: string;
  updated_at: string;
}

export interface PickupInput {
  badge_number: string;
  name: string;
  pickup_date: string;
  schedule: Schedule;
  mc: string;
  group_code: GroupCode | "";
  device_running: string;
  change_time: string; // datetime-local: Y-m-dTH:i
  expired_date: string;
  expired_time: string;
  material: Material | "";
  material_value: string;
  serial_no: string;
  other: string;
  reason_code: string; // "" | "1".."5"
  alarm_sensor: "" | "yes" | "no";
  remarks: string;
  sign_opr: string;
  sign_tech: string;
  sign_upe: string;
  scan_ids?: number[];
}

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface Counts {
  total: number;
  morning: number;
  night: number;
}

export interface DateCount extends Counts {
  date: string;
}

export interface GroupCount extends Counts {
  group_code: GroupCode;
}

export interface DashboardData {
  totals: Counts;
  today: Counts;
  by_date: DateCount[];
  by_group: GroupCount[];
  latest: Pickup[];
}

export interface ReportData {
  date_from: string;
  date_to: string;
  totals: Counts;
  by_date: DateCount[];
  by_group: GroupCount[];
}

export interface ScanResult {
  id: number;
  field: "badge" | "lot_tag";
  raw_value: string;
  parsed_value: string;
  format_name: string | null;
}

export interface Employee {
  id: number;
  badge_number: string;
  name: string;
}
