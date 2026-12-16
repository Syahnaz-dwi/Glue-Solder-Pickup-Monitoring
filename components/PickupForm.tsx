"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { currentShift } from "@/lib/format";
import { useScanner } from "@/lib/useScanner";
import { GROUPS, MATERIALS, REASONS, type Employee, type Material, type Pickup, type PickupInput, type ScanResult } from "@/lib/types";

type FieldName = keyof Omit<PickupInput, "scan_ids">;
type Notice = { type: "success" | "error" | "warning" | "info"; text: string } | null;

// Urutan pindah kolom saat menekan Enter.
const ORDER: FieldName[] = [
  "badge_number",
  "name",
  "pickup_date",
  "mc",
  "group_code",
  "device_running",
  "change_time",
  "expired_date",
  "expired_time",
  // Halaman kanan buku
  "material",
  "material_value",
  "serial_no",
  "other",
  "reason_code",
  "alarm_sensor",
  "remarks",
  "sign_opr",
  "sign_tech",
  "sign_upe",
];

const LABELS: Record<FieldName, string> = {
  badge_number: "Badge Number",
  name: "Name",
  pickup_date: "Date",
  schedule: "Schedule",
  mc: "MC (DAC/DAG/CB)",
  group_code: "Group",
  device_running: "Device Running",
  change_time: "Change Time",
  expired_date: "Expired Date",
  expired_time: "Expired Time",
  material: "SMART 7 / SOLDER / FUJI FILM",
  material_value: "Nilai",
  serial_no: "Serial No.",
  other: "Other",
  reason_code: "Reason To Change",
  alarm_sensor: "Alarm Sensor",
  remarks: "Remarks",
  sign_opr: "Sign OPR",
  sign_tech: "Sign TECH",
  sign_upe: "Sign UPE",
};

const RIGHT_PAGE_EMPTY = {
  material: "",
  material_value: "",
  serial_no: "",
  other: "",
  reason_code: "",
  alarm_sensor: "",
  remarks: "",
  sign_opr: "",
  sign_tech: "",
  sign_upe: "",
} as const;

function emptyForm(): PickupInput {
  const shift = currentShift();
  return {
    badge_number: "",
    name: "",
    pickup_date: shift.date,
    schedule: shift.schedule,
    mc: "",
    group_code: "",
    device_running: "",
    change_time: "",
    expired_date: "",
    expired_time: "",
    ...RIGHT_PAGE_EMPTY,
  };
}

function fromPickup(p: Pickup): PickupInput {
  return {
    badge_number: p.badge_number,
    name: p.name,
    pickup_date: p.pickup_date,
    schedule: p.schedule,
    mc: p.mc,
    group_code: p.group_code,
    device_running: p.device_running,
    change_time: p.change_time.replace(" ", "T").slice(0, 16),
    expired_date: p.expired_date ?? "",
    expired_time: p.expired_time ? p.expired_time.slice(0, 5) : "",
    material: p.material ?? "",
    material_value: p.material_value ?? "",
    serial_no: p.serial_no ?? "",
    other: p.other ?? "",
    reason_code: p.reason_code ? String(p.reason_code) : "",
    alarm_sensor: p.alarm_sensor === null ? "" : p.alarm_sensor ? "yes" : "no",
    remarks: p.remarks ?? "",
    sign_opr: p.sign_opr ?? "",
    sign_tech: p.sign_tech ?? "",
    sign_upe: p.sign_upe ?? "",
  };
}

interface Props {
  pickup?: Pickup; // ada = mode edit
  onSaved?: (pickup: Pickup) => void;
  onCancel?: () => void;
  onDateChange?: (date: string) => void;
  nextNumber?: number;
}

export default function PickupForm({ pickup, onSaved, onCancel, onDateChange, nextNumber }: Props) {
  const isEdit = Boolean(pickup);
  const formRef = useRef<HTMLFormElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);

  const [form, setForm] = useState<PickupInput>(() => (pickup ? fromPickup(pickup) : emptyForm()));
  const [scanIds, setScanIds] = useState<{ badge?: number; lot_tag?: number }>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [nameInfo, setNameInfo] = useState<string>("");
  const [deviceInfo, setDeviceInfo] = useState<string>("");
  const [keep, setKeep] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState<string>("");

  const focus = useCallback((name: FieldName | "save") => {
    // Tunggu render selesai sebelum memindahkan fokus.
    requestAnimationFrame(() => {
      if (name === "save") return saveRef.current?.focus();
      const el = formRef.current?.elements.namedItem(name);
      if (el instanceof HTMLElement) {
        el.focus();
        if (el instanceof HTMLInputElement && el.type === "text") el.select();
      }
    });
  }, []);

  const setField = useCallback((name: FieldName, value: string) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => {
      if (!e[name]) return e;
      const next = { ...e };
      delete next[name];
      return next;
    });
  }, []);

  useEffect(() => {
    onDateChange?.(form.pickup_date);
  }, [form.pickup_date, onDateChange]);

  // Fokus awal di Badge Number agar langsung siap scan.
  useEffect(() => {
    if (!isEdit) focus("badge_number");
  }, [isEdit, focus]);

  /* ---------- Badge Number ---------- */

  const lookupEmployee = useCallback(
    async (badge: string, moveFocus: boolean) => {
      try {
        const emp = await api<Employee>(`/employees/${badge}`);
        setField("name", emp.name);
        setNameInfo("Nama terisi otomatis dari data karyawan. Bisa diedit jika salah.");
        if (moveFocus) focus("mc");
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setField("name", "");
          setNameInfo("Badge belum terdaftar. Isi nama secara manual (akan tersimpan untuk scan berikutnya).");
          if (moveFocus) focus("name");
        } else {
          setNotice({ type: "error", text: (err as Error).message });
        }
      }
    },
    [focus, setField],
  );

  const handleBadgeScan = useCallback(
    async (raw: string) => {
      setBusy(true);
      try {
        const scan = await api<ScanResult>("/scans", {
          method: "POST",
          body: { field: "badge", raw_value: raw, input_method: "scanner" },
        });
        setField("badge_number", scan.parsed_value);
        setScanIds((s) => ({ ...s, badge: scan.id }));
        setNotice({ type: "info", text: `Badge ${scan.parsed_value} terbaca.` });
        await lookupEmployee(scan.parsed_value, true);
      } catch (err) {
        setField("badge_number", "");
        setNameInfo("");
        setNotice({ type: "error", text: (err as Error).message });
        focus("badge_number");
      } finally {
        setBusy(false);
      }
    },
    [focus, lookupEmployee, setField],
  );

  /* ---------- Device Running (Lot Tag) ---------- */

  const handleLotScan = useCallback(
    async (raw: string) => {
      setBusy(true);
      try {
        const scan = await api<ScanResult>("/scans", {
          method: "POST",
          body: { field: "lot_tag", raw_value: raw, input_method: "scanner" },
        });
        setField("device_running", scan.parsed_value);
        setScanIds((s) => ({ ...s, lot_tag: scan.id }));
        setDeviceInfo(
          scan.format_name
            ? `Barcode terbaca sebagai: ${scan.format_name}`
            : "Format barcode belum dikenal, disimpan sesuai kode yang terbaca.",
        );
        setNotice({ type: "info", text: `Lot Tag ${scan.parsed_value} terbaca.` });
        focus("change_time");
      } catch (err) {
        setDeviceInfo("");
        if (err instanceof ApiError && err.status === 422) {
          // Barcode lain dari Lot Tag (Lot ID, Product, dll.) → ditolak, scan ulang.
          setField("device_running", "");
          setNotice({ type: "error", text: err.message });
          focus("device_running");
        } else {
          // Server tidak terjangkau: tetap gunakan kode yang terbaca.
          setField("device_running", raw);
          setNotice({ type: "warning", text: `Scan tidak tercatat di log: ${(err as Error).message}` });
          focus("change_time");
        }
      } finally {
        setBusy(false);
      }
    },
    [focus, setField],
  );

  /* ---------- Scanner ---------- */

  useScanner(formRef, {
    onScan: (target, value) => {
      if (target.name === "badge_number") void handleBadgeScan(value);
      else if (target.name === "device_running") void handleLotScan(value);
    },
    onMisplacedScan: (target, before) => {
      const name = target.name as FieldName;
      if (!(target instanceof HTMLInputElement && (target.type === "radio" || target.type === "checkbox"))) {
        setField(name, before);
      }
      setNotice({
        type: "error",
        text: `Hasil scan masuk ke kolom "${LABELS[name] ?? name}" dan dibatalkan. Klik kolom Badge Number atau Device Running, lalu scan ulang.`,
      });
    },
    onEnter: (target) => {
      const name = target.name as FieldName;
      if (name === "badge_number") {
        const badge = form.badge_number.trim();
        if (!/^\d{8}$/.test(badge)) {
          setErrors((e) => ({ ...e, badge_number: "Badge Number harus 8 digit angka." }));
          return;
        }
        void lookupEmployee(badge, true);
        return;
      }
      const idx = ORDER.indexOf(name);
      // Alarm Sensor hanya aktif untuk Reason 1; lewati jika nonaktif.
      const next = ORDER.slice(idx + 1).find((k) => k !== "alarm_sensor" || form.reason_code === "1");
      if (idx >= 0 && next) focus(next);
      else focus("save");
    },
  });

  /* ---------- Simpan ---------- */

  const resetAfterSave = useCallback(() => {
    if (keep) {
      setForm((f) => ({
        ...emptyForm(),
        badge_number: f.badge_number,
        name: f.name,
        pickup_date: f.pickup_date,
        schedule: f.schedule,
        group_code: f.group_code,
      }));
      setScanIds({});
      setDeviceInfo("");
      focus("mc");
    } else {
      setForm(emptyForm());
      setScanIds({});
      setNameInfo("");
      setDeviceInfo("");
      focus("badge_number");
    }
  }, [focus, keep]);

  const submit = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault();
      if (saving || busy) return;

      const missing: Record<string, string> = {};
      (["badge_number", "name", "pickup_date", "mc", "group_code", "device_running", "change_time"] as FieldName[]).forEach(
        (k) => {
          if (!String(form[k]).trim()) missing[k] = `${LABELS[k]} wajib diisi.`;
        },
      );
      if (form.badge_number && !/^\d{8}$/.test(form.badge_number.trim())) {
        missing.badge_number = "Badge Number harus 8 digit angka.";
      }
      if (Object.keys(missing).length) {
        setErrors(missing);
        setNotice({ type: "error", text: "Lengkapi kolom yang wajib diisi." });
        focus(ORDER.find((k) => missing[k]) ?? "badge_number");
        return;
      }

      setSaving(true);
      try {
        const body = {
          ...form,
          reason_code: form.reason_code || null,
          alarm_sensor: form.reason_code === "1" && form.alarm_sensor ? form.alarm_sensor === "yes" : null,
          scan_ids: [scanIds.badge, scanIds.lot_tag].filter((v): v is number => typeof v === "number"),
        };
        const saved = isEdit
          ? await api<Pickup>(`/pickups/${pickup!.id}`, { method: "PUT", body })
          : await api<Pickup>("/pickups", { method: "POST", body });

        setErrors({});
        setNotice({
          type: "success",
          text: isEdit
            ? "Perubahan tersimpan."
            : `Tersimpan: ${saved.name} · ${saved.mc} · ${saved.device_running}. Siap scan berikutnya.`,
        });
        onSaved?.(saved);
        if (!isEdit) resetAfterSave();
      } catch (err) {
        if (err instanceof ApiError && Object.keys(err.errors).length) {
          const fe: Record<string, string> = {};
          Object.entries(err.errors).forEach(([k, v]) => (fe[k] = v[0]));
          setErrors(fe);
        }
        setNotice({ type: "error", text: (err as Error).message });
      } finally {
        setSaving(false);
      }
    },
    [busy, focus, form, isEdit, onSaved, pickup, resetAfterSave, saving, scanIds],
  );

  // Ctrl+S untuk menyimpan.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submit]);

  /* ---------- Tampilan ---------- */

  const inputCls = (name: string) =>
    `w-full rounded-md border bg-white px-3 py-2 text-[0.9375rem] text-slate-900 outline-none transition focus:ring-2 ${
      errors[name] ? "border-red-500 focus:ring-red-200" : "border-slate-300 focus:border-blue-500 focus:ring-blue-100"
    }`;

  const scanCls = (name: string) =>
    `w-full rounded-md border-2 bg-white px-3 py-2.5 font-mono text-lg tracking-wide text-slate-900 outline-none transition ${
      errors[name]
        ? "border-red-500"
        : focused === name
          ? "border-emerald-500 ring-4 ring-emerald-100"
          : "border-slate-300"
    }`;

  const err = (name: string) =>
    errors[name] ? <p className="mt-1 text-sm text-red-600">{errors[name]}</p> : null;

  const scanBadge = (name: string) =>
    focused === name ? (
      <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-700">SIAP SCAN</span>
    ) : (
      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500">scan / ketik</span>
    );

  const noticeCls: Record<NonNullable<Notice>["type"], string> = {
    success: "border-emerald-300 bg-emerald-50 text-emerald-800",
    error: "border-red-300 bg-red-50 text-red-800",
    warning: "border-amber-300 bg-amber-50 text-amber-900",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  };

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onFocus={(e) => setFocused((e.target as HTMLElement).getAttribute("name") ?? "")}
      onBlur={() => setFocused("")}
      autoComplete="off"
      className="space-y-5"
    >
      <div aria-live="polite" className="min-h-[2.875rem]">
        {notice && (
          <div className={`rounded-md border px-4 py-2.5 text-sm font-medium ${noticeCls[notice.type]}`}>{notice.text}</div>
        )}
      </div>

      {!isEdit && nextNumber !== undefined && (
        <p className="text-sm text-slate-500">
          No. <span className="font-semibold text-slate-800">{nextNumber}</span> untuk tanggal ini
        </p>
      )}

      {/* Baris 1: Badge & Name */}
      <div className="grid grid-cols-2 gap-5">
        <div>
          <label htmlFor="badge_number" className="mb-1 flex items-center text-sm font-semibold text-slate-700">
            Badge Number {scanBadge("badge_number")}
          </label>
          <input
            id="badge_number"
            name="badge_number"
            data-scan="badge"
            inputMode="numeric"
            maxLength={8}
            placeholder="Scan kartu karyawan"
            value={form.badge_number}
            onChange={(e) => {
              setField("badge_number", e.target.value.replace(/\D/g, "").slice(0, 8));
              setScanIds((s) => ({ ...s, badge: undefined }));
            }}
            onBlur={() => {
              if (/^\d{8}$/.test(form.badge_number) && !form.name) void lookupEmployee(form.badge_number, false);
            }}
            className={scanCls("badge_number")}
          />
          {err("badge_number")}
        </div>
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-semibold text-slate-700">
            Name
          </label>
          <input
            id="name"
            name="name"
            maxLength={100}
            placeholder="Terisi otomatis / ketik manual"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            className={`${inputCls("name")} py-2.5 text-lg`}
          />
          {nameInfo && !errors.name && <p className="mt-1 text-sm text-slate-500">{nameInfo}</p>}
          {err("name")}
        </div>
      </div>

      {/* Baris 2: Date, Schedule, MC, Group */}
      <div className="grid grid-cols-4 gap-5">
        <div>
          <label htmlFor="pickup_date" className="mb-1 block text-sm font-semibold text-slate-700">
            Date
          </label>
          <input
            id="pickup_date"
            name="pickup_date"
            type="date"
            value={form.pickup_date}
            onChange={(e) => setField("pickup_date", e.target.value)}
            className={inputCls("pickup_date")}
          />
          {err("pickup_date")}
        </div>
        <fieldset>
          <legend className="mb-1 block text-sm font-semibold text-slate-700">Schedule</legend>
          <div className="grid grid-cols-2 overflow-hidden rounded-md border border-slate-300">
            {(["morning", "night"] as const).map((s) => (
              <label
                key={s}
                className={`flex cursor-pointer items-center justify-center gap-2 py-2 text-[0.9375rem] font-medium transition ${
                  form.schedule === s ? "bg-slate-800 text-white" : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="schedule"
                  value={s}
                  checked={form.schedule === s}
                  onChange={() => setField("schedule", s)}
                  className="sr-only"
                />
                {s === "morning" ? "Morning" : "Night"}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">Otomatis sesuai jam shift</p>
        </fieldset>
        <div>
          <label htmlFor="mc" className="mb-1 block text-sm font-semibold text-slate-700">
            MC (DAC/DAG/CB)
          </label>
          <input
            id="mc"
            name="mc"
            maxLength={20}
            placeholder="mis. C10"
            value={form.mc}
            onChange={(e) => setField("mc", e.target.value.toUpperCase())}
            className={inputCls("mc")}
          />
          {err("mc")}
        </div>
        <div>
          <label htmlFor="group_code" className="mb-1 block text-sm font-semibold text-slate-700">
            Group
          </label>
          <select
            id="group_code"
            name="group_code"
            value={form.group_code}
            onChange={(e) => setField("group_code", e.target.value)}
            className={inputCls("group_code")}
          >
            <option value="">Pilih group</option>
            {GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          {err("group_code")}
        </div>
      </div>

      {/* Baris 3: Device Running */}
      <div>
        <label htmlFor="device_running" className="mb-1 flex items-center text-sm font-semibold text-slate-700">
          Device Running {scanBadge("device_running")}
        </label>
        <input
          id="device_running"
          name="device_running"
          data-scan="lot_tag"
          maxLength={100}
          placeholder="Scan barcode BASIC TYPE pada Lot Tag"
          value={form.device_running}
          onChange={(e) => {
            setField("device_running", e.target.value);
            setScanIds((s) => ({ ...s, lot_tag: undefined }));
            setDeviceInfo("");
          }}
          className={scanCls("device_running")}
        />
        {deviceInfo && !errors.device_running && <p className="mt-1 text-sm text-slate-500">{deviceInfo}</p>}
        {err("device_running")}
      </div>

      {/* Baris 4: Change Time, Expired Date, Expired Time */}
      <div className="grid grid-cols-3 gap-5">
        <div>
          <label htmlFor="change_time" className="mb-1 block text-sm font-semibold text-slate-700">
            Change Time
          </label>
          <input
            id="change_time"
            name="change_time"
            type="datetime-local"
            value={form.change_time}
            onChange={(e) => setField("change_time", e.target.value)}
            className={inputCls("change_time")}
          />
          {err("change_time")}
        </div>
        <div>
          <label htmlFor="expired_date" className="mb-1 block text-sm font-semibold text-slate-700">
            Expired Date
          </label>
          <input
            id="expired_date"
            name="expired_date"
            type="date"
            value={form.expired_date}
            onChange={(e) => setField("expired_date", e.target.value)}
            className={inputCls("expired_date")}
          />
          {err("expired_date")}
        </div>
        <div>
          <label htmlFor="expired_time" className="mb-1 block text-sm font-semibold text-slate-700">
            Expired Time
          </label>
          <input
            id="expired_time"
            name="expired_time"
            type="time"
            value={form.expired_time}
            onChange={(e) => setField("expired_time", e.target.value)}
            className={inputCls("expired_time")}
          />
          {err("expired_time")}
        </div>
      </div>

      {/* Halaman kanan buku: data penggantian */}
      <fieldset className="space-y-5 rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-800">
          Data Penggantian <span className="font-normal text-slate-400">(halaman kanan buku, boleh dilengkapi nanti)</span>
        </legend>

        <div className="grid grid-cols-4 gap-5">
          <div>
            <label htmlFor="material" className="mb-1 block text-sm font-semibold text-slate-700">
              SMART 7 / SOLDER / FUJI FILM
            </label>
            <select
              id="material"
              name="material"
              value={form.material}
              onChange={(e) => setField("material", e.target.value as Material | "")}
              className={inputCls("material")}
            >
              <option value="">Pilih kolom</option>
              {MATERIALS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            {err("material")}
          </div>
          <div>
            <label htmlFor="material_value" className="mb-1 block text-sm font-semibold text-slate-700">
              Nilai <span className="font-normal text-slate-400">(isi kolom tsb.)</span>
            </label>
            <input
              id="material_value"
              name="material_value"
              maxLength={20}
              placeholder="mis. 20.5"
              value={form.material_value}
              onChange={(e) => setField("material_value", e.target.value)}
              className={inputCls("material_value")}
            />
            {err("material_value")}
          </div>
          <div>
            <label htmlFor="serial_no" className="mb-1 block text-sm font-semibold text-slate-700">
              Serial No.
            </label>
            <input
              id="serial_no"
              name="serial_no"
              maxLength={50}
              placeholder="mis. 277210"
              value={form.serial_no}
              onChange={(e) => setField("serial_no", e.target.value)}
              className={inputCls("serial_no")}
            />
            {err("serial_no")}
          </div>
          <div>
            <label htmlFor="other" className="mb-1 block text-sm font-semibold text-slate-700">
              Other
            </label>
            <input
              id="other"
              name="other"
              maxLength={100}
              value={form.other}
              onChange={(e) => setField("other", e.target.value)}
              className={inputCls("other")}
            />
            {err("other")}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-5">
          <div className="col-span-2">
            <label htmlFor="reason_code" className="mb-1 block text-sm font-semibold text-slate-700">
              Reason To Change
            </label>
            <select
              id="reason_code"
              name="reason_code"
              value={form.reason_code}
              onChange={(e) => {
                setField("reason_code", e.target.value);
                if (e.target.value !== "1") setField("alarm_sensor", "");
              }}
              className={inputCls("reason_code")}
            >
              <option value="">Pilih alasan</option>
              {REASONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.code}. {r.label}
                </option>
              ))}
            </select>
            {err("reason_code")}
          </div>
          <div>
            <label htmlFor="alarm_sensor" className="mb-1 block text-sm font-semibold text-slate-700">
              Alarm Sensor <span className="font-normal text-slate-400">(alasan 1)</span>
            </label>
            <select
              id="alarm_sensor"
              name="alarm_sensor"
              value={form.alarm_sensor}
              disabled={form.reason_code !== "1"}
              onChange={(e) => setField("alarm_sensor", e.target.value)}
              className={`${inputCls("alarm_sensor")} disabled:bg-slate-100 disabled:text-slate-400`}
            >
              <option value="">–</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
            {err("alarm_sensor")}
          </div>
          <div>
            <label htmlFor="remarks" className="mb-1 block text-sm font-semibold text-slate-700">
              Remarks
            </label>
            <input
              id="remarks"
              name="remarks"
              maxLength={255}
              placeholder="mis. empty"
              value={form.remarks}
              onChange={(e) => setField("remarks", e.target.value)}
              className={inputCls("remarks")}
            />
            {err("remarks")}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-5">
          {(["sign_opr", "sign_tech", "sign_upe"] as const).map((k) => (
            <div key={k}>
              <label htmlFor={k} className="mb-1 block text-sm font-semibold text-slate-700">
                {LABELS[k]}
              </label>
              <input
                id={k}
                name={k}
                maxLength={50}
                placeholder="Nama / paraf"
                value={form[k]}
                onChange={(e) => setField(k, e.target.value)}
                className={inputCls(k)}
              />
              {err(k)}
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center justify-between border-t border-slate-200 pt-4">
        {!isEdit ? (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-4 w-4" />
            Pertahankan Badge, Name, Date, Schedule & Group setelah simpan
          </label>
        ) : (
          <span />
        )}
        <div className="flex gap-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
          )}
          {!isEdit && (
            <button
              type="button"
              onClick={() => {
                setForm(emptyForm());
                setScanIds({});
                setErrors({});
                setNameInfo("");
                setDeviceInfo("");
                setNotice(null);
                focus("badge_number");
              }}
              className="rounded-md border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Kosongkan
            </button>
          )}
          <button
            ref={saveRef}
            type="submit"
            disabled={saving || busy}
            className="rounded-md bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan"}{" "}
            <span className="ml-1 text-xs font-normal opacity-75">Ctrl+S</span>
          </button>
        </div>
      </div>
    </form>
  );
}
