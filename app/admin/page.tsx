import { ArrowRight, BookOpenText, CheckCircle2, FileText, GraduationCap, ShieldCheck, Users } from "lucide-react";

const statCards = [
  {
    label: "Total Siswa",
    value: "840",
    detail: "+12 semester ini",
    badge: "bg-[#dff9e8] text-[#2b9f58]",
    icon: Users,
    tint: "bg-[#edf8ef]",
  },
  {
    label: "Total Guru",
    value: "45",
    detail: "Status Aktif",
    badge: "bg-[#eaf0ff] text-[#3f6ad8]",
    icon: GraduationCap,
    tint: "bg-[#eef3ff]",
  },
  {
    label: "Total Kelas",
    value: "24",
    detail: "Tahun Ajaran Saat Ini",
    badge: "bg-[#f1f1f1] text-[#5d5d5d]",
    icon: BookOpenText,
    tint: "bg-[#f6f6f6]",
  },
  {
    label: "Laporan Tertunda",
    value: "12",
    detail: "Perlu Ditinjau",
    badge: "bg-[#ffe6e6] text-[#d15656]",
    icon: FileText,
    tint: "bg-[#fff1f1]",
  },
];

const managementCards = [
  {
    title: "Kelola Kelas & Siswa",
    icon: Users,
    leftLabel: "PRACTIJA",
    items: [
      { label: "Kelas 10", value: 280, color: "bg-[#2f8d51]" },
      { label: "Kelas 11", value: 265, color: "bg-[#4b7ae0]" },
      { label: "Kelas 12", value: 295, color: "bg-[#ebc45a]" },
    ],
  },
  {
    title: "Kelola Guru & Mapel",
    icon: GraduationCap,
    leftLabel: "SPESIALISASI GURU",
    items: [
      { label: "Matematika (6)", value: null },
      { label: "IPA (8)", value: null },
      { label: "Bahasa (10)", value: null },
      { label: "Seni Budaya (4)", value: null },
    ],
  },
];

const activityCards = [
  {
    title: "Monitoring Aktivitas",
    icon: ShieldCheck,
    items: [
      { label: "Jadwal Ujian Tengah Semester Diterbitkan", detail: "2 jam lalu oleh Dept Akademik" },
      { label: "Orientasi Guru Baru Selesai", detail: "Kemarin oleh HR" },
      { label: "Pemeriksaan Pajerma Siswa Diumumkan", detail: "2 hari lalu oleh Kepala Sekolah" },
    ],
  },
  {
    title: "Rekap & Laporan",
    icon: FileText,
    items: [
      { label: "Laporan_Kehadiran_Sep.pdf", type: "file" },
      { label: "Jadwal_Kelas_7.xlsx", type: "file" },
    ],
  },
];

export default function AdminDashboard() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px] 2xl:text-[52px]">
            Selamat Datang, Administrator
          </h1>
          <p className="mt-4 text-[20px] text-[#4d4d4d]">
            Berikut adalah ringkasan terbaru dari SMK Citra Negara.
          </p>
        </div>

        <button className="flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-3 text-base font-semibold text-[#2a2a2a]">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#2a2a2a] text-xs">◌</span>
          Tahun Ajaran 2023/2024
        </button>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-4">
        {statCards.map(({ label, value, detail, badge, icon: Icon, tint }) => (
          <div key={label} className={`rounded-[22px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]`}>
            <div className="flex items-center justify-between">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${tint}`}>
                <Icon size={24} className="text-[#1e1e1e]" />
              </div>
              {label === "Total Siswa" ? (
                <div className={`rounded-full px-2 py-1 text-xs font-semibold ${badge}`}>
                  +12 semester ini
                </div>
              ) : label === "Total Guru" ? (
                <div className={`rounded-full px-2 py-1 text-xs font-semibold ${badge}`}>
                  Status Aktif
                </div>
              ) : null}
            </div>

            <div className="mt-6">
              <div className="text-[18px] font-medium text-[#4d4d4d]">{label}</div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <div className="text-[40px] font-black leading-none text-[#1b1b1b] 2xl:text-[54px]">{value}</div>
                {label === "Total Kelas" ? (
                  <div className="text-sm text-[#4d4d4d]">Tahun Ajaran Saat Ini</div>
                ) : null}
              </div>
              {label === "Laporan Tertunda" ? (
                <div className="mt-4 text-sm font-medium text-[#d15656]">Perlu Ditinjau</div>
              ) : label === "Total Siswa" || label === "Total Guru" ? (
                <div className="mt-4 text-sm text-[#4d4d4d]">{detail}</div>
              ) : (
                <div className="mt-4 text-sm text-[#4d4d4d]">{detail}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10">
        <h2 className="text-3xl font-black text-[#1b1b1b] 2xl:text-[38px]">Pintasan Manajemen</h2>
      </div>

      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
        {managementCards.map(({ title, icon: Icon, leftLabel, items }) => (
          <div key={title} className="rounded-[24px] border border-[#d7ddd8] bg-[#f7f8f7] p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e8efeb] text-[#1b1b1b]">
                  <Icon size={20} />
                </div>
                <h3 className="text-2xl font-black text-[#1b1b1b] 2xl:text-[32px]">{title}</h3>
              </div>
              <button className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d7ddd8] bg-white text-[#1b1b1b]">
                <ArrowRight size={18} />
              </button>
            </div>

            <div className="mt-6">
              {leftLabel && (
                <div className="mb-4 text-[12px] font-bold uppercase tracking-[0.18em] text-[#5c5c5c]">
                  {leftLabel}
                </div>
              )}

              {title === "Kelola Kelas & Siswa" ? (
                <div className="space-y-4">
                  {items.map((item) => {
                    const { label, value, color } = item as {
                      label: string;
                      value: number;
                      color: string;
                    };

                    return (
                      <div key={label} className="flex items-center gap-3">
                        <div className="min-w-[80px] text-[16px] font-medium text-[#1b1b1b]">{label}</div>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#e5e7e6]">
                          <div className={`h-full rounded-full ${color}`} style={{ width: `${(value / 295) * 100}%` }} />
                        </div>
                        <div className="min-w-[40px] text-right text-[16px] font-semibold text-[#4d4d4d]">{value}</div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {items.map(({ label }) => (
                    <button
                      key={label}
                      className="rounded-full border border-[#d7ddd8] bg-[#f0f4f1] px-3 py-1.5 text-sm font-medium text-[#2a2a2a]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
        {activityCards.map(({ title, icon: Icon, items }) => (
          <div key={title} className="rounded-[24px] border border-[#d7ddd8] bg-[#f7f8f7] p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e8efeb] text-[#1b1b1b]">
                  <Icon size={20} />
                </div>
                <h3 className="text-2xl font-black text-[#1b1b1b] 2xl:text-[32px]">{title}</h3>
              </div>
              <button className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d7ddd8] bg-white text-[#1b1b1b]">
                <ArrowRight size={18} />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              {items.map((item) => {
                const isFile = "type" in item && item.type === "file";

                return (
                  <div key={item.label} className="rounded-xl border border-[#d7ddd8] bg-white p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#eaf4ee] text-[#2f8d51]">
                        {isFile ? <FileText size={16} /> : <CheckCircle2 size={16} />}
                      </div>
                      <div className="flex-1">
                        <div className="text-[18px] font-medium text-[#1b1b1b]">{item.label}</div>
                        {"detail" in item && item.detail ? (
                          <div className="text-sm text-[#5c5c5c]">{item.detail}</div>
                        ) : null}
                      </div>
                      {isFile ? <div className="text-xl text-[#2f8d51]">↓</div> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
