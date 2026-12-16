import { fmtDate, fmtDateTime, fmtTime, reasonLabel } from "@/lib/format";
import { MATERIALS, type Pickup } from "@/lib/types";

const dash = <span className="text-slate-300">–</span>;

interface Props {
  rows: Pickup[];
  startNumber?: number;
  onEdit?: (p: Pickup) => void;
  onDelete?: (p: Pickup) => void;
  empty?: string;
}

/** Tabel dengan kolom yang sama seperti buku pencatatan. */
export default function PickupTable({ rows, startNumber = 1, onEdit, onDelete, empty = "Belum ada data." }: Props) {
  const actions = Boolean(onEdit || onDelete);
  const th = "border-b border-slate-200 px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500";
  const td = "border-b border-slate-100 px-3 py-2 text-sm text-slate-800 whitespace-nowrap";

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead className="bg-slate-50">
          <tr>
            <th className={`${th} w-12 text-center`}>No.</th>
            <th className={th}>Badge Number</th>
            <th className={th}>Name</th>
            <th className={th}>Date</th>
            <th className={`${th} text-center`}>Schedule</th>
            <th className={th}>MC</th>
            <th className={`${th} text-center`}>Group</th>
            <th className={th}>Device Running</th>
            <th className={th}>Change Time</th>
            <th className={th}>Expired Date</th>
            <th className={th}>Expired Time</th>
            <th className={th}>Glue/Solder</th>
            <th className={th}>Serial No.</th>
            <th className={th}>Other</th>
            <th className={`${th} text-center`}>Reason</th>
            <th className={th}>Remarks</th>
            <th className={th}>OPR</th>
            <th className={th}>TECH</th>
            <th className={th}>UPE</th>
            {actions && <th className={`${th} text-right`}>Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={actions ? 20 : 19} className="px-3 py-10 text-center text-sm text-slate-400">
                {empty}
              </td>
            </tr>
          )}
          {rows.map((p, i) => (
            <tr key={p.id} className="hover:bg-slate-50">
              <td className={`${td} text-center tabular-nums text-slate-500`}>{startNumber + i}</td>
              <td className={`${td} font-mono`}>{p.badge_number}</td>
              <td className={td}>{p.name}</td>
              <td className={`${td} tabular-nums`}>{fmtDate(p.pickup_date)}</td>
              <td className={`${td} text-center`}>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    p.schedule === "morning" ? "bg-orange-50 text-orange-800" : "bg-blue-50 text-blue-800"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.schedule === "morning" ? "var(--color-morning)" : "var(--color-night)" }} />
                  {p.schedule === "morning" ? "Morning" : "Night"}
                </span>
              </td>
              <td className={td}>{p.mc}</td>
              <td className={`${td} text-center font-semibold`}>{p.group_code}</td>
              <td className={`${td} font-mono`}>{p.device_running}</td>
              <td className={`${td} tabular-nums`}>{fmtDateTime(p.change_time)}</td>
              <td className={`${td} tabular-nums`}>{fmtDate(p.expired_date) || dash}</td>
              <td className={`${td} tabular-nums`}>{fmtTime(p.expired_time) || dash}</td>
              <td className={td}>
                {p.material ? (
                  <>
                    <span className="text-xs font-semibold text-slate-500">{MATERIALS.find((m) => m.value === p.material)?.label}</span>{" "}
                    <span className="tabular-nums">{p.material_value}</span>
                  </>
                ) : (
                  p.material_value || dash
                )}
              </td>
              <td className={`${td} font-mono`}>{p.serial_no || dash}</td>
              <td className={td}>{p.other || dash}</td>
              <td className={`${td} text-center`}>{reasonLabel(p.reason_code, p.alarm_sensor) || dash}</td>
              <td className={td}>{p.remarks || dash}</td>
              <td className={td}>{p.sign_opr || dash}</td>
              <td className={td}>{p.sign_tech || dash}</td>
              <td className={td}>{p.sign_upe || dash}</td>
              {actions && (
                <td className={`${td} text-right`}>
                  {onEdit && (
                    <button onClick={() => onEdit(p)} className="rounded px-2 py-1 text-sm font-medium text-blue-700 hover:bg-blue-50">
                      Edit
                    </button>
                  )}
                  {onDelete && (
                    <button onClick={() => onDelete(p)} className="ml-1 rounded px-2 py-1 text-sm font-medium text-red-700 hover:bg-red-50">
                      Hapus
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
