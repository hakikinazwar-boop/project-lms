import { ArrowRight, ChevronLeft, ChevronRight, FileText, Filter, Search } from "lucide-react";

const activities = [
  {
    name: "Drs. Supriyanto",
    message: "mengunggah modul baru untuk Math 11A",
    tag: "Unggah Materi",
    tagColor: "bg-[#e7f5eb] text-[#2d8a4f]",
    detail: "10 menit yang lalu",
  },
  {
    name: "Ibu Ratna",
    message: "menilai tugas untuk Biology 10C",
    tag: "Penilaian",
    tagColor: "bg-[#e8ebff] text-[#4a67ca]",
    detail: "45 menit yang lalu",
  },
  {
    name: "Pak Budi",
    message: "memulai sesi langsung untuk History 12B",
    tag: "Kelas Langsung",
    tagColor: "bg-[#fff0c8] text-[#8a6400]",
    detail: "1 jam yang lalu",
  },
  {
    name: "Kepala Sekolah",
    message: "memasang pengumuman untuk Semua Guru",
    tag: "Pengumuman",
    tagColor: "bg-[#dff7e8] text-[#2d8a4f]",
    detail: "2 jam yang lalu",
  },
];

export default function MonitoringPage() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px] 2xl:text-[52px]">Monitoring Aktivitas Guru</h1>
          <p className="mt-4 text-[20px] text-[#4d4d4d]">Gambaran real-time keterlibatan staf dan aktivitas akademik.</p>
        </div>

        <div className="flex gap-3">
          <button className="flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-3 text-base font-semibold text-[#2a2a2a]">
            <Filter size={18} />
            Filter
          </button>
          <button className="flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-3 text-base font-semibold text-[#2a2a2a]">
            <FileText size={18} />
            Hari Ini
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        <div className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
          <div className="flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#2f8d51]">
              <FileText size={24} />
            </div>
          </div>
          <div className="mt-6 text-[18px] text-[#4d4d4d]">Total Materi Diunggah</div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="text-[40px] font-black leading-none text-[#1b1b1b] 2xl:text-[54px]">142</div>
            <div className="rounded-full bg-[#dff7e8] px-2 py-1 text-xs font-semibold text-[#2d8a4f]">+12%</div>
          </div>
          <div className="mt-4 text-sm text-[#4d4d4d]">Disebut data pelajaran aktif hari ini</div>
        </div>

        <div className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#2f8d51]">
            <Search size={24} />
          </div>
          <div className="mt-6 text-[18px] text-[#4d4d4d]">Sesi Aktif</div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="text-[40px] font-black leading-none text-[#1b1b1b] 2xl:text-[54px]">28</div>
            <div className="text-sm text-[#4d4d4d]">Langsung</div>
          </div>
          <div className="mt-4 text-sm text-[#4d4d4d]">Guru yang sedang mengajar</div>
        </div>

        <div className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#2f8d51]">
            <FileText size={24} />
          </div>
          <div className="mt-6 text-[18px] text-[#4d4d4d]">Kelas Dijajar Hari Ini</div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="text-[40px] font-black leading-none text-[#1b1b1b] 2xl:text-[54px]">86</div>
            <div className="text-sm text-[#4d4d4d]">dari 120 Terjadwal</div>
          </div>
          <div className="mt-4 h-2 rounded-full bg-[#edf1ed]">
            <div className="h-full w-[72%] rounded-full bg-[#2f8d51]" />
          </div>
        </div>
      </div>

      <div className="mt-10 rounded-[24px] border border-[#d7ddd8] bg-[#f7f8f7] p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
        <h2 className="text-2xl font-black text-[#1b1b1b] 2xl:text-[32px]">Feed Aktivitas Terbaru</h2>

        <div className="mt-6 space-y-4">
          {activities.map((item, index) => (
            <div key={index} className="rounded-[20px] border border-[#d7ddd8] bg-white p-4">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eaf4ee] text-[#2d8a4f] font-bold">
                  {item.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                </div>

                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="text-[18px] font-bold text-[#1b1b1b]">{item.name}</div>
                    <div className="text-[18px] text-[#4d4d4d]">{item.message}</div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${item.tagColor}`}>{item.tag}</span>
                    <span className="text-sm text-[#4d4d4d]">{item.detail}</span>
                  </div>

                  {index === 0 ? (
                    <div className="mt-4 rounded-xl border border-[#d7ddd8] bg-[#f3f6f4] px-3 py-2 text-sm text-[#4d4d4d]">
                      Calculus_Chapter4_Notes.pdf
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-center">
          <button className="rounded-xl border border-[#d7ddd8] bg-white px-5 py-3 text-base font-semibold text-[#2a2a2a]">
            Muat Aktivitas Lainnya
          </button>
        </div>
      </div>
    </>
  );
}
