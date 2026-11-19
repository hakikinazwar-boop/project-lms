"use client";

import { useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  UserRound,
} from "lucide-react";

const reportOptions = [
  {
    id: "teacher",
    title: "Aktivitas Guru",
    description: "Kehadiran, rencana pelajaran, dan metrik interaksi kelas.",
    icon: UserRound,
  },
  {
    id: "student",
    title: "Performa Siswa",
    description: "Nilai, catatan kehadiran, dan penilaian perilaku.",
    icon: BarChart3,
  },
] as const;

const recentReports = [
  { title: "Teacher_Act_Oct.pdf", date: "Hari ini, 09:41", size: "2.4 MB", format: "pdf" },
  { title: "Student_Perf_Q3.xlsx", date: "Kemarin", size: "1.1 MB", format: "excel" },
  { title: "Annual_Overview_2024.pdf", date: "12 Okt", size: "5.7 MB", format: "pdf" },
  { title: "Class_Attendance_Q3.xlsx", date: "01 Okt", size: "1.2 MB", format: "excel" },
] as const;

export default function LaporanPage() {
  const [selectedReport, setSelectedReport] = useState<(typeof reportOptions)[number]["id"]>("teacher");
  const [format, setFormat] = useState<"pdf" | "excel">("pdf");

  return (
    <div className="mx-auto w-full max-w-[1440px]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[40px] 2xl:text-[44px]">
            Rekap Aktivitas
          </h1>
          <p className="mt-1 text-base text-[#4d4d4d]">
            Buat, konfigurasi, dan unduh laporan administrasi.
          </p>
        </div>

        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-xl bg-[#08752c] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(8,117,44,0.18)] transition hover:bg-[#066323]"
        >
          <Download size={17} />
          Unduh Semua Laporan
        </button>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(250px,0.9fr)]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#e4e9e5] bg-white p-5 shadow-[0_8px_22px_rgba(33,43,38,0.04)]">
            <h2 className="mb-4 text-lg font-bold text-[#222]">Pilih Laporan</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {reportOptions.map(({ id, title, description, icon: Icon }) => {
                const selected = selectedReport === id;

                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedReport(id)}
                    className={`rounded-xl border-2 p-4 text-left transition ${
                      selected
                        ? "border-[#08752c] bg-white"
                        : "border-[#d7ddd8] bg-white hover:border-[#83b895]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full ${
                          id === "teacher"
                            ? "bg-[#e6e9ff] text-[#343c83]"
                            : "bg-[#fff4a8] text-[#544c00]"
                        }`}
                      >
                        <Icon size={18} />
                      </div>
                      <span
                        aria-hidden="true"
                        className={`mt-1 flex h-4 w-4 items-center justify-center rounded-full border ${
                          selected ? "border-[#08752c]" : "border-[#bcc5bf]"
                        }`}
                      >
                        {selected ? <span className="h-2 w-2 rounded-full bg-[#08752c]" /> : null}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-[#222]">{title}</h3>
                    <p className="mt-1 text-xs leading-5 text-[#5e655f]">{description}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#e4e9e5] bg-white p-5 shadow-[0_8px_22px_rgba(33,43,38,0.04)]">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-[#222]">
                <CalendarDays size={19} className="text-[#4d5a50]" />
                Rentang Tanggal
              </h2>
              <div className="space-y-3">
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[#59615b]">
                  Tanggal Mulai
                  <input
                    type="date"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#cfd8d1] bg-[#f7f9f7] px-3 text-sm font-normal text-[#333] focus:border-[#08752c] focus:outline-none focus:ring-2 focus:ring-[#08752c]/10"
                  />
                </label>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[#59615b]">
                  Tanggal Selesai
                  <input
                    type="date"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#cfd8d1] bg-[#f7f9f7] px-3 text-sm font-normal text-[#333] focus:border-[#08752c] focus:outline-none focus:ring-2 focus:ring-[#08752c]/10"
                  />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-[#e4e9e5] bg-white p-5 shadow-[0_8px_22px_rgba(33,43,38,0.04)]">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-[#222]">
                <FileText size={19} className="text-[#4d5a50]" />
                Format File
              </h2>
              <div className="space-y-3">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-[#cfd8d1] px-3 py-2 text-sm text-[#333] transition hover:bg-[#f7f9f7]">
                  <input
                    type="radio"
                    name="report-format"
                    value="pdf"
                    checked={format === "pdf"}
                    onChange={() => setFormat("pdf")}
                    className="h-4 w-4 accent-[#08752c]"
                  />
                  <FileText size={17} className="text-[#d64a4a]" />
                  Dokumen PDF (.pdf)
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-[#cfd8d1] px-3 py-2 text-sm text-[#333] transition hover:bg-[#f7f9f7]">
                  <input
                    type="radio"
                    name="report-format"
                    value="excel"
                    checked={format === "excel"}
                    onChange={() => setFormat("excel")}
                    className="h-4 w-4 accent-[#08752c]"
                  />
                  <FileSpreadsheet size={17} className="text-[#3e9b5b]" />
                  Spreadsheet Excel (.xlsx)
                </label>
              </div>
              <p className="mt-3 text-xs text-[#737a75]">
                {format === "pdf" ? "Format PDF dipilih." : "Format Excel dipilih."}
              </p>
            </section>
          </div>
        </div>

        <aside className="rounded-2xl border border-[#e4e9e5] bg-white p-5 shadow-[0_8px_22px_rgba(33,43,38,0.04)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#222]">Unduhan Terbaru</h2>
            <button type="button" className="text-xs font-bold text-[#08752c] hover:underline">
              Lihat Semua
            </button>
          </div>
          <div className="mt-3 divide-y divide-[#edf0ed]">
            {recentReports.map((report) => (
              <div key={report.title} className="flex items-center gap-3 py-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    report.format === "pdf"
                      ? "bg-[#fff0f0] text-[#d64a4a]"
                      : "bg-[#eaf7ed] text-[#3e9b5b]"
                  }`}
                >
                  {report.format === "pdf" ? <FileText size={17} /> : <FileSpreadsheet size={17} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-[#252a26]">{report.title}</div>
                  <div className="text-xs text-[#737a75]">
                    {report.date} · {report.size}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Unduh ${report.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#637067] transition hover:bg-[#f1f5f2] hover:text-[#08752c]"
                >
                  <Download size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#f6f8f6] px-3 py-2 text-xs text-[#69716b]">
            <GraduationCap size={16} className="shrink-0 text-[#08752c]" />
            Laporan akademik SMK Citra Negara
          </div>
        </aside>
      </div>
    </div>
  );
}
