import { Search, TrendingUp, Download, ChevronLeft, ChevronRight } from "lucide-react";

const nilaiRows = [
  { nama: "Andi Setiawan", kelas: "10 PPLG 1", mapel: "Pemrograman Dasar", nilai: 92 },
  { nama: "Budi Wijaya", kelas: "11 AKL 1", mapel: "Akuntansi", nilai: 88 },
  { nama: "Citra Putri", kelas: "12 DKV 1", mapel: "Desain Grafis", nilai: 90 },
  { nama: "Dewi Puspita", kelas: "10 PPLG 1", mapel: "Matematika", nilai: 85 },
];

export default function NilaiPage() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px] 2xl:text-[52px]">Nilai</h1>
          <p className="mt-4 text-[20px] text-[#4d4d4d]">Kelola dan rekap nilai siswa secara terstruktur.</p>
        </div>

        <button className="rounded-xl bg-[#2f8d51] px-5 py-3 text-base font-semibold text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]">
          + Import Nilai
        </button>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <div className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#2f8d51]">
            <TrendingUp size={24} />
          </div>
          <div className="mt-6 text-[18px] text-[#4d4d4d]">Rata-rata Kelas</div>
          <div className="mt-3 text-[40px] font-black leading-none text-[#1b1b1b] 2xl:text-[54px]">88.4</div>
        </div>

        <div className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#2f8d51]">
            <TrendingUp size={24} />
          </div>
          <div className="mt-6 text-[18px] text-[#4d4d4d]">Siswa Tuntas</div>
          <div className="mt-3 text-[40px] font-black leading-none text-[#1b1b1b] 2xl:text-[54px]">74%</div>
        </div>

        <div className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#eaf4ee] text-[#2f8d51]">
            <Download size={24} />
          </div>
          <div className="mt-6 text-[18px] text-[#4d4d4d]">Ekspor Data</div>
          <button className="mt-4 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-2 text-sm font-semibold text-[#2a2a2a]">
            Unduh Rekap Nilai
          </button>
        </div>
      </div>

      <div className="mt-10 rounded-[24px] border border-[#d7ddd8] bg-[#f7f8f7] p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
        <div className="flex items-center justify-between gap-4">
          <div className="relative w-[360px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={18} />
            <input
              type="text"
              placeholder="Cari nama siswa..."
              className="h-[52px] w-full rounded-full border border-[#d7ddd8] bg-white pl-11 pr-4 text-base text-[#222] placeholder:text-[#6a6a6a] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 overflow-x-auto rounded-[18px] border border-[#d7ddd8] bg-white">
          <table className="w-full min-w-[640px] text-left">
            <thead className="bg-[#f2f4f2] text-[14px] font-semibold uppercase tracking-[0.12em] text-[#5a5a5a]">
              <tr>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3">Mata Pelajaran</th>
                <th className="px-4 py-3">Nilai</th>
              </tr>
            </thead>
            <tbody>
              {nilaiRows.map((row) => (
                <tr key={row.nama} className="border-t border-[#e5e7e6]">
                  <td className="px-4 py-4 text-[#1b1b1b] font-medium">{row.nama}</td>
                  <td className="px-4 py-4 text-[#4d4d4d]">{row.kelas}</td>
                  <td className="px-4 py-4 text-[#4d4d4d]">{row.mapel}</td>
                  <td className="px-4 py-4">
                    <span className="rounded-full bg-[#dff7e8] px-2.5 py-1 text-sm font-semibold text-[#2d8a4f]">
                      {row.nilai}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
