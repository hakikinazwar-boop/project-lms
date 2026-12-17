"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Download, Filter, RefreshCw, Search } from "lucide-react";
import type { PrincipalActivity } from "@/lib/principal-monitoring";

type MonitoringData = {
  activities: PrincipalActivity[];
  updatedAt: string;
};

function relativeTime(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit yang lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam yang lalu`;
  return `${Math.floor(hours / 24)} hari yang lalu`;
}

function resultClass(result: PrincipalActivity["result"]) {
  if (result === "Berhasil" || result === "Selesai") {
    return "bg-[#e7f5eb] text-[#258342]";
  }
  if (result === "Disimpan") return "bg-[#fff4cc] text-[#806900]";
  return "bg-[#e8efff] text-[#4965b4]";
}

export function PrincipalMonitoring({ initialData }: { initialData: MonitoringData }) {
  const [activities, setActivities] = useState(initialData.activities);
  const [updatedAt, setUpdatedAt] = useState(initialData.updatedAt);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("Semua");
  const [visibleCount, setVisibleCount] = useState(5);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const response = await fetch("/api/Kepsek/monitoring", { cache: "no-store" });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        throw new Error(result.message ?? "Aktivitas gagal dimuat.");
      }
      const result = await response.json() as MonitoringData;
      setActivities(result.activities);
      setUpdatedAt(result.updatedAt);
      setNotice("");
    } catch (error) {
      console.error("Gagal menyegarkan monitoring Kepsek:", error);
      setNotice(error instanceof Error ? error.message : "Aktivitas gagal dimuat.");
    } finally {
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refresh(true);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const filteredActivities = useMemo(
    () => activities.filter((activity) =>
      (roleFilter === "Semua" || activity.role === roleFilter) &&
      `${activity.actor} ${activity.action} ${activity.detail} ${activity.category}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
    [activities, roleFilter, search],
  );
  const visibleActivities = filteredActivities.slice(0, visibleCount);

  async function downloadReport() {
    setDownloading(true);
    setNotice("");
    try {
      const response = await fetch("/api/Kepsek/laporan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportType: "monitoring" }),
      });
      if (!response.ok) {
        const result = await response.json() as { message?: string };
        setNotice(result.message ?? "Laporan aktivitas gagal dibuat.");
        return;
      }
      const filename = response.headers
        .get("Content-Disposition")
        ?.match(/filename="([^"]+)"/)?.[1] ?? "monitoring-aktivitas.csv";
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Laporan aktivitas berhasil diunduh dan disimpan ke arsip.");
    } catch (error) {
      console.error("Gagal mengunduh laporan monitoring Kepsek:", error);
      setNotice("Tidak dapat menghubungi server untuk mengunduh laporan.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="mx-auto max-w-[1440px]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#202923] sm:text-3xl">
            Monitoring Aktivitas Real-time
          </h1>
          <p className="mt-1 text-sm text-[#69746c]">
            Pantau aktivitas guru dan siswa yang tercatat di sistem.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <label className="relative">
            <Filter size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#657267]" />
            <span className="sr-only">Filter jenis pengguna</span>
            <select
              value={roleFilter}
              onChange={(event) => {
                setRoleFilter(event.target.value);
                setVisibleCount(5);
              }}
              className="h-10 appearance-none rounded-lg border border-[#dce4dd] bg-white pl-9 pr-3 text-xs font-medium text-[#4c5c50] outline-none focus:border-[#55a432]"
            >
              <option>Semua</option>
              <option>Guru</option>
              <option>Siswa</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#dce4dd] bg-white px-3 text-xs font-semibold text-[#4c5c50] hover:bg-[#f5f8f5] disabled:opacity-60"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Memuat..." : "Segarkan"}
          </button>
          <button
            type="button"
            onClick={downloadReport}
            disabled={downloading}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#087b24] px-3 text-xs font-semibold text-white hover:bg-[#06651d] disabled:opacity-60"
          >
            <Download size={15} /> {downloading ? "Memproses..." : "Download Report"}
          </button>
        </div>
      </div>

      <article className="mt-6 overflow-hidden rounded-xl border border-[#cad8c9] bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-[#e1e9e1] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-[#29332c]">Feed Aktivitas Terbaru</h2>
            <p className="mt-1 text-[10px] text-[#829087]">
              Diperbarui {relativeTime(updatedAt)} · refresh otomatis setiap 30 detik
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#e1f3e5] px-3 py-1 text-[10px] font-bold text-[#087b24]">
            <Activity size={12} /> Live
          </span>
        </div>

        <div className="flex items-center border-b border-[#e1e9e1] px-5 py-3 print:hidden">
          <label className="relative block w-full sm:max-w-[350px]">
            <span className="sr-only">Cari aktivitas, nama, atau detail</span>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7b867d]" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setVisibleCount(5);
              }}
              placeholder="Cari aktivitas..."
              className="h-9 w-full rounded-lg border border-[#dce4dd] bg-[#fbfcfb] pl-9 pr-3 text-xs outline-none focus:border-[#55a432]"
            />
          </label>
        </div>

        <div className="divide-y divide-[#e1e9e1]">
          {visibleActivities.map((activity) => (
            <article key={activity.id} className="flex items-start gap-3 px-5 py-5 sm:gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eaf1ff] text-sm font-bold text-[#5268c8]">
                {activity.actor.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                  <p className="text-sm font-semibold text-[#202923]">{activity.actor}</p>
                  <span className="text-[11px] text-[#647067]">({activity.role})</span>
                  <span className="text-sm text-[#4d5a50]">{activity.action}</span>
                </div>
                <p className="mt-1 text-sm leading-5 text-[#536056]">{activity.detail}</p>
                {activity.attachmentName ? (
                  <p className="mt-2 inline-flex items-center gap-2 rounded-lg bg-[#f3f6f4] px-3 py-2 text-xs text-[#566258]">
                    <Download size={13} /> {activity.attachmentName}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#f0f3f0] px-2.5 py-1 text-[10px] font-semibold text-[#57635a]">
                    {activity.category}
                  </span>
                  <span className="text-[10px] text-[#748076]">{relativeTime(activity.createdAt)}</span>
                </div>
              </div>
              <span className={`mt-1 shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${resultClass(activity.result)}`}>
                {activity.result}
              </span>
            </article>
          ))}
          {!visibleActivities.length ? (
            <p className="px-5 py-12 text-center text-sm text-[#829087]">
              {activities.length
                ? "Tidak ada aktivitas yang cocok dengan filter."
                : "Belum ada aktivitas yang tercatat."}
            </p>
          ) : null}
        </div>

        {visibleCount < filteredActivities.length ? (
          <div className="border-t border-[#e1e9e1] bg-[#fbfcfb] px-5 py-3 text-center print:hidden">
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + 5)}
              className="text-xs font-semibold text-[#087b24] hover:underline"
            >
              Muat Lebih Banyak
            </button>
          </div>
        ) : null}
      </article>
      <p className="mt-3 text-[10px] text-[#829087]">
        Feed menampilkan aktivitas yang berhasil tersimpan. Kegagalan permintaan tidak tercatat sebagai aktivitas di database.
      </p>
      {notice ? <p role="status" className="mt-3 rounded-lg bg-[#f0f8ec] px-3 py-2 text-xs text-[#397d25]">{notice}</p> : null}
    </section>
  );
}
