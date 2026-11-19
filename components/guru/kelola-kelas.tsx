"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ClipboardCheck, Eye, GraduationCap, Plus, Users, X } from "lucide-react";
import type { AttendanceStatus } from "@/models";

type ClassData = {
  id: string;
  name: string;
  grade: number;
  academicYear: string;
  subjects: string[];
  students: {
    id: string;
    name: string;
    nisn: string;
    attendance: AttendanceStatus | null;
  }[];
};

export function TeacherClassManagement({ classes, date }: { classes: ClassData[]; date: string }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"create" | "detail" | "attendance" | null>(null);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [attendanceValues, setAttendanceValues] = useState<Record<string, AttendanceStatus | "">>({});
  const [message, setMessage] = useState("");
  const [isCreatingClass, setIsCreatingClass] = useState(false);
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);
  const selectedClass = classes.find((item) => item.id === selectedClassId);

  function openAttendance(classroom: ClassData) {
    setSelectedClassId(classroom.id);
    setAttendanceValues(
      Object.fromEntries(classroom.students.map((student) => [student.id, student.attendance ?? ""])),
    );
    setMessage("");
    setDialog("attendance");
  }

  async function createClass(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsCreatingClass(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/Guru/kelas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          grade: Number(formData.get("grade")),
          academicYear: formData.get("academicYear"),
        }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setMessage(result.message ?? "Kelas gagal ditambahkan.");
        return;
      }

      setDialog(null);
      router.refresh();
    } catch (error) {
      console.error("Gagal menghubungi server untuk membuat kelas:", error);
      setMessage("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsCreatingClass(false);
    }
  }

  async function saveAttendance() {
    if (!selectedClass) return;
    setMessage("");
    if (selectedClass.students.some((student) => !attendanceValues[student.id])) {
      setMessage("Pilih status kehadiran untuk setiap siswa sebelum menyimpan.");
      return;
    }

    setIsSavingAttendance(true);
    try {
      const response = await fetch("/api/Guru/absensi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom: selectedClass.id,
          date,
          records: selectedClass.students.map((student) => ({
            student: student.id,
            status: attendanceValues[student.id],
          })),
        }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setMessage(result.message ?? "Absensi gagal disimpan.");
        return;
      }

      setDialog(null);
      router.refresh();
    } catch (error) {
      console.error("Gagal menghubungi server untuk menyimpan absensi:", error);
      setMessage("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsSavingAttendance(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#faf8ff] px-4 py-6 text-[#292733] sm:px-8 sm:py-8">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-[#77727f]"><Link href="/guru" className="hover:text-[#493381]">Dashboard</Link> / Kelola Kelas</p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#493381]">SMK Citra Negara · Portal Guru</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Daftar Kelas</h1>
            <p className="mt-2 text-sm text-[#77727f]">Kelola siswa dan absensi untuk setiap kelas yang Anda ampu.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMessage("");
              setDialog("create");
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#493381] px-4 py-3 text-sm font-semibold text-white hover:bg-[#3f2a74]"
          >
            <Plus size={18} /> Tambah Kelas Baru
          </button>
        </div>

        {message && !dialog ? (
          <p role="status" className="mb-5 rounded-xl border border-[#e2def0] bg-white px-4 py-3 text-sm text-[#493381]">{message}</p>
        ) : null}

        {classes.length ? (
          <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {classes.map((item, index) => (
              <article key={item.id} className="overflow-hidden rounded-2xl border border-[#eeeaf4] bg-white shadow-[0_8px_20px_rgba(45,34,72,0.04)]">
                <div className={`h-1.5 ${["bg-[#71ce37]", "bg-[#493381]", "bg-[#b2a000]"][index % 3]}`} />
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex rounded-full bg-[#eef7e7] px-2.5 py-1 text-xs font-medium text-[#47772e]">
                        {item.subjects.length ? item.subjects.join(", ") : "Wali Kelas"}
                      </span>
                      <h2 className="mt-3 text-xl font-bold text-[#493381]">{item.name}</h2>
                    </div>
                    <span className="rounded-full bg-[#eee8fb] p-2.5 text-[#493381]"><GraduationCap size={19} /></span>
                  </div>
                  <p className="mt-3 text-sm text-[#625d6b]">Kelas {item.grade} · Tahun Ajaran {item.academicYear}</p>
                  <p className="mt-4 flex items-center gap-2 rounded-lg bg-[#f4f1fb] px-3 py-2 text-sm font-semibold text-[#493381]">
                    <Users size={16} /> {item.students.length} Siswa
                  </p>
                </div>
                <div className="flex gap-2 border-t border-[#eeeaf4] p-4">
                  <button
                    type="button"
                    disabled={!item.students.length}
                    onClick={() => openAttendance(item)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#d9d4e4] px-3 py-2 text-sm font-medium text-[#625d6b] hover:bg-[#f4f1fb] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ClipboardCheck size={15} /> Absensi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClassId(item.id);
                      setMessage("");
                      setDialog("detail");
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#eee8ff] px-3 py-2 text-sm font-semibold text-[#493381] hover:bg-[#e5dcff]"
                  >
                    <Eye size={15} /> Lihat
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#d9d4e4] bg-white px-5 py-14 text-center">
            <Users size={30} className="mx-auto text-[#8b7caf]" />
            <p className="mt-3 font-semibold">Belum ada kelas yang ditugaskan</p>
            <p className="mt-1 text-sm text-[#77727f]">Buat kelas baru atau minta Admin mengatur penugasan kelas Anda.</p>
          </div>
        )}
      </div>

      {dialog ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#21183a]/45 p-4" onClick={() => setDialog(null)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-dialog-title"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#493381]">SMK Citra Negara</p>
                <h2 id="class-dialog-title" className="mt-1 text-xl font-bold">
                  {dialog === "create"
                    ? "Tambah Kelas Baru"
                    : dialog === "attendance"
                      ? `Absensi ${selectedClass?.name ?? ""}`
                      : `Detail ${selectedClass?.name ?? "Kelas"}`}
                </h2>
              </div>
              <button type="button" onClick={() => setDialog(null)} aria-label="Tutup" className="rounded-lg p-2 text-[#625d6b] hover:bg-[#f4f1fb]">
                <X size={19} />
              </button>
            </div>

            {message ? <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{message}</p> : null}

            {dialog === "create" ? (
              <form onSubmit={createClass} className="space-y-4">
                <label className="block text-sm font-medium">
                  Nama kelas
                  <input name="name" required minLength={3} maxLength={60} placeholder="Contoh: 10 PPLG 1" className="mt-2 h-11 w-full rounded-lg border border-[#e2def0] px-3 outline-none focus:border-[#7661ac]" />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Tingkat SMK
                    <select name="grade" required defaultValue="10" className="mt-2 h-11 w-full rounded-lg border border-[#e2def0] bg-white px-3 outline-none focus:border-[#7661ac]">
                      {[10, 11, 12].map((grade) => <option key={grade} value={grade}>Kelas {grade}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-medium">
                    Tahun ajaran
                    <input name="academicYear" required pattern="[0-9]{4}/[0-9]{4}" placeholder="2026/2027" defaultValue={classes[0]?.academicYear ?? ""} title="Gunakan format tahun ajaran, misalnya 2026/2027" className="mt-2 h-11 w-full rounded-lg border border-[#e2def0] px-3 outline-none focus:border-[#7661ac]" />
                  </label>
                </div>
                <p className="rounded-lg bg-[#f7f4fc] px-3 py-2.5 text-xs leading-5 text-[#625d6b]">
                  Kelas ini akan ditautkan ke akun Anda sebagai wali kelas. Data siswa ditambahkan oleh Admin.
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setDialog(null)} className="rounded-lg border border-[#d9d4e4] px-4 py-2.5 text-sm font-medium text-[#625d6b]">Batal</button>
                  <button type="submit" disabled={isCreatingClass} className="rounded-lg bg-[#493381] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                    {isCreatingClass ? "Menyimpan..." : "Simpan Kelas"}
                  </button>
                </div>
              </form>
            ) : null}

            {dialog === "detail" && selectedClass ? (
              <div>
                <div className="grid gap-3 rounded-xl bg-[#f7f4fc] p-4 text-sm sm:grid-cols-3">
                  <p><span className="block text-xs text-[#77727f]">Tingkat</span><strong>Kelas {selectedClass.grade}</strong></p>
                  <p><span className="block text-xs text-[#77727f]">Tahun ajaran</span><strong>{selectedClass.academicYear}</strong></p>
                  <p><span className="block text-xs text-[#77727f]">Jumlah siswa</span><strong>{selectedClass.students.length} siswa</strong></p>
                </div>
                <h3 className="mb-3 mt-5 font-semibold">Daftar Siswa</h3>
                {selectedClass.students.length ? (
                  <div className="overflow-x-auto rounded-xl border border-[#eeeaf4]">
                    <table className="w-full min-w-[440px] text-left text-sm">
                      <thead className="bg-[#faf9fc] text-xs uppercase text-[#77727f]">
                        <tr><th className="px-4 py-3">Nama Siswa</th><th className="px-4 py-3">NISN</th><th className="px-4 py-3">Absensi Hari Ini</th></tr>
                      </thead>
                      <tbody>
                        {selectedClass.students.map((student) => (
                          <tr key={student.id} className="border-t border-[#eeeaf4]">
                            <td className="px-4 py-3 font-medium">{student.name}</td>
                            <td className="px-4 py-3 text-[#625d6b]">{student.nisn || "—"}</td>
                            <td className="px-4 py-3 text-[#625d6b]">{student.attendance ?? "Belum diisi"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="rounded-lg bg-[#faf9fc] px-4 py-6 text-center text-sm text-[#77727f]">Belum ada siswa aktif di kelas ini.</p>}
              </div>
            ) : null}

            {dialog === "attendance" && selectedClass ? (
              <div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[#625d6b]">Tanggal: <strong>{date}</strong></p>
                  <button
                    type="button"
                    onClick={() => setAttendanceValues(Object.fromEntries(selectedClass.students.map((student) => [student.id, "Hadir"])))}
                    className="rounded-lg bg-[#eef7e7] px-3 py-2 text-xs font-semibold text-[#47772e] hover:bg-[#e2f1d8]"
                  >
                    Tandai semua hadir
                  </button>
                </div>
                {selectedClass.students.length ? (
                  <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
                    {selectedClass.students.map((student) => (
                      <label key={student.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#eeeaf4] px-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{student.name}</span>
                          <span className="text-xs text-[#77727f]">{student.nisn || "NISN belum tersedia"}</span>
                        </span>
                        <select
                          aria-label={`Status kehadiran ${student.name}`}
                          value={attendanceValues[student.id] ?? ""}
                          onChange={(event) => setAttendanceValues((current) => ({
                            ...current,
                            [student.id]: event.target.value as AttendanceStatus | "",
                          }))}
                          className="h-9 min-w-36 rounded-lg border border-[#e2def0] bg-white px-2 text-sm outline-none focus:border-[#7661ac]"
                        >
                          <option value="">Pilih status</option>
                          {(["Hadir", "Izin", "Sakit", "Alpa"] as const).map((status) => <option key={status} value={status}>{status}</option>)}
                        </select>
                      </label>
                    ))}
                  </div>
                ) : <p className="rounded-lg bg-[#faf9fc] px-4 py-6 text-center text-sm text-[#77727f]">Belum ada siswa aktif untuk diabsen.</p>}
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => setDialog(null)} className="rounded-lg border border-[#d9d4e4] px-4 py-2.5 text-sm font-medium text-[#625d6b]">Batal</button>
                  <button type="button" disabled={isSavingAttendance || !selectedClass.students.length} onClick={saveAttendance} className="rounded-lg bg-[#493381] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                    {isSavingAttendance ? "Menyimpan..." : "Simpan Absensi"}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
}
