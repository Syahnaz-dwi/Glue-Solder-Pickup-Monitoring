"use client";

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import PageHeader from "@/components/PageHeader";
import PickupForm from "@/components/PickupForm";
import PickupTable from "@/components/PickupTable";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import type { Pickup } from "@/lib/types";

export default function NewPickupPage() {
  const [date, setDate] = useState("");
  const [rows, setRows] = useState<Pickup[]>([]);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!date) return;
    api<{ data: Pickup[] }>("/pickups", { query: { all: 1, date_from: date, date_to: date } })
      .then((r) => setRows([...r.data].sort((a, b) => a.id - b.id)))
      .catch(() => setRows([]));
  }, [date, reload]);

  const onSaved = useCallback(() => setReload((n) => n + 1), []);

  return (
    <>
      <PageHeader
        title="New Pickup"
        subtitle="Klik kolom Badge Number atau Device Running, lalu scan. Enter memindahkan kursor; simpan dengan tombol Simpan atau Ctrl+S."
      />

      <Card>
        <PickupForm onSaved={onSaved} onDateChange={setDate} nextNumber={rows.length + 1} />
      </Card>

      <Card title={`Pickup tanggal ${fmtDate(date)} (${rows.length})`} className="mt-6">
        <PickupTable rows={rows} empty="Belum ada pickup pada tanggal ini." />
      </Card>
    </>
  );
}
