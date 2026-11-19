import { Filter, Search, Pencil, Trash2, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";

const classes = [
  { name: "10 PPLG 1", count: 32, teacher: "Bpk. Ahmad Susanto", wali: "Wali Kelas" },
  { name: "11 AKL 1", count: 30, teacher: "Ibu Ratna Dewi", wali: "Wali Kelas" },
  { name: "12 DKV 1", count: 34, teacher: "Bpk. Budhi Pratama", wali: "Wali Kelas" },
];

const students = [
  { name: "Andi Setiawan", nisn: "0012345678", kelas: "12PPLG 1", status: "Aktif", initials: "AS", color: "bg-[#dff7e8] text-[#2d8a4f]" },
  { name: "Budi Wijaya", nisn: "0012345679", kelas: "11 AKL 1", status: "Aktif", initials: "BW", color: "bg-[#e7ecff] text-[#4a67ca]" },
  { name: "Citra Putri", nisn: "0012345680", kelas: "12 DKV 1", status: "Tidak Aktif", initials: "CP", color: "bg-[#f2f2f2] text-[#5d5d5d]" },
  { name: "Dewi Puspita", nisn: "0012345681", kelas: "10 PPLG 1", status: "Aktif", initials: "DP", color: "bg-[#eaf6dc] text-[#5a8f35]" },
];

export default function KelasSiswaPage() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[18px] font-medium text-[#4d4d4d]">Dashboard &gt; Kelas & Siswa</div>
          <h1 className="mt-3 text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px] 2xl:text-[52px]">Kelola Kelas & Siswa</h1>
        </div>

        <div className="flex gap-3">
          <button className="flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-3 text-base font-semibold text-[#2a2a2a]">
            <Filter size={18} />
            Filter
          </button>
          <button className="rounded-xl bg-[#2f8d51] px-5 py-3 text-base font-semibold text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]">
            + Tambah Baru
          </button>
        </div>
      </div>

      <div className="mt-8 grid min-w-0 gap-6 2xl:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <h2 className="text-[28px] font-black text-[#1b1b1b]">Ikhtisar Kelas</h2>

          {classes.map((item) => (
            <div key={item.name} className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
              <div className="flex items-center justify-between">
                <div className="text-[40px] font-black leading-none text-[#1b1b1b] 2xl:text-[54px]">{item.name}</div>
                <div className="rounded-full bg-[#edf5ef] px-3 py-1 text-sm font-semibold text-[#2d8a4f]">
                  {item.count} Siswa
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 text-[18px] text-[#4d4d4d]">
                <span>{item.teacher}</span>
              </div>
              <div className="mt-1 text-[18px] text-[#4d4d4d]">&amp; Wali Kelas</div>
            </div>
          ))}
        </div>

        <div className="rounded-[24px] border border-[#d7ddd8] bg-[#f7f8f7] p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
          <div className="flex items-center justify-between gap-4">
            <div className="relative w-full max-w-[420px]">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={18} />
              <input
                type="text"
                placeholder="Cari berdasarkan Nama atau NISN"
                className="h-[52px] w-full rounded-xl border border-[#d7ddd8] bg-white pl-11 pr-4 text-base text-[#222] placeholder:text-[#6a6a6a] focus:outline-none"
              />
            </div>

            <button className="flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-white px-4 py-3 text-base font-medium text-[#2a2a2a]">
              Sort by: Name (A-Z)
              <ArrowUpDown size={16} />
            </button>
          </div>

          <div className="mt-5 overflow-x-auto rounded-[18px] border border-[#d7ddd8] bg-white">
            <table className="w-full min-w-[680px] text-left">
              <thead className="bg-[#f2f4f2] text-[14px] font-semibold uppercase tracking-[0.12em] text-[#5a5a5a]">
                <tr>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="px-4 py-3">NISN</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.nisn} className="border-t border-[#e5e7e6]">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${student.color}`}>
                          {student.initials}
                        </div>
                        <div className="font-medium text-[#1b1b1b]">{student.name}</div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-[#4d4d4d]">{student.nisn}</td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-[#f2f2f2] px-2.5 py-1 text-sm font-semibold text-[#1b1b1b]">
                        {student.kelas}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-sm font-semibold ${student.status === "Aktif" ? "bg-[#dff7e8] text-[#2d8a4f]" : "bg-[#f2f2f2] text-[#5d5d5d]"}`}>
                        {student.status}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3 text-[#2a2a2a]">
                        <button className="rounded-md border border-[#d7ddd8] bg-[#f0f4f1] p-2"><Pencil size={16} /></button>
                        <button className="rounded-md border border-[#d7ddd8] bg-[#f0f4f1] p-2"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex items-center justify-between text-sm text-[#4d4d4d]">
            <div>Showing 1 to 10 of 96 entries</div>
            <div className="flex items-center gap-2">
              <button className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d7ddd8] bg-white"><ChevronLeft size={16} /></button>
              <button className="flex h-8 w-8 items-center justify-center rounded-md bg-[#2f8d51] text-white">1</button>
              <button className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d7ddd8] bg-white">2</button>
              <button className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d7ddd8] bg-white">3</button>
              <button className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d7ddd8] bg-white"><ChevronRight size={16} /></button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
