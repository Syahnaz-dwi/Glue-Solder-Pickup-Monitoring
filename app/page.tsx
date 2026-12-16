"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Card from "@/components/Card";
import { DateBars, GroupBars, Legend, StatCard } from "@/components/Charts";
import PageHeader from "@/components/PageHeader";
import PickupTable from "@/components/PickupTable";
import { api } from "@/lib/api";
import { fillDates, toYmd } from "@/lib/format";
import type { DashboardData } from "@/lib/types";

function last14(): { from: string; to: string } {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 13);
  return { from: toYmd(from), to: toYmd(to) };
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardData>("/dashboard")
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Ringkasan pengambilan Glue/Solder">
        <Link href="/new-pickup" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          + New Pickup
        </Link>
      </PageHeader>

      {error && <p className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</p>}
      {!data && !error && <p className="text-sm text-slate-500">Memuat data...</p>}

      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-5">
            <StatCard label="Total Pickup" value={data.totals.total} hint={`Hari ini: ${data.today.total}`} />
            <StatCard label="Total Morning" value={data.totals.morning} hint={`Hari ini: ${data.today.morning}`} swatch="var(--color-morning)" />
            <StatCard label="Total Night" value={data.totals.night} hint={`Hari ini: ${data.today.night}`} swatch="var(--color-night)" />
          </div>

          <div className="grid grid-cols-3 gap-5">
            <Card title="Rekap per Tanggal (14 hari terakhir)" action={<Legend />} className="col-span-2">
              <DateBars data={fillDates(data.by_date, last14().from, last14().to)} />
            </Card>
            <Card title="Rekap per Group" action={<Legend />}>
              <GroupBars data={data.by_group} />
            </Card>
          </div>

          <Card
            title="Data Pickup Terbaru"
            action={
              <Link href="/history" className="text-sm font-medium text-blue-700 hover:underline">
                Lihat semua →
              </Link>
            }
          >
            <PickupTable rows={data.latest} />
          </Card>
        </div>
      )}
    </>
  );
}
