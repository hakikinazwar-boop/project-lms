"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, Pencil, Plus, Search, Trash2, Users, X } from "lucide-react";

type Classroom = {
  id: string;
  name: string;
  academicYear: string;
  status: "Aktif" | "Tidak Aktif";
};

type Student = {
  _id: string;
  role: string;
  name: string;
  email: string;
  nisn?: string;
  classroom?: string;
  status: "Aktif" | "Tidak Aktif";
};

type StudentForm = {
  name: string;
  email: string;
  nisn: string;
  password: string;
  classroomId: string;
  status: Student["status"];
};

const emptyForm: StudentForm = {
  name: "",
  email: "",
  nisn: "",
  password: "",
  classroomId: "",
  status: "Aktif",
};

export function ClassStudentManagement() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [form, setForm] = useState<StudentForm>(emptyForm);

  async function loadData() {
    const response = await fetch("/api/Admin/users");
    const result = await response.json() as {
      users?: Student[];
      classrooms?: Classroom[];
      message?: string;
    };
    if (!response.ok || !result.users || !result.classrooms) {
      throw new Error(result.message ?? "Data kelas dan siswa gagal dimuat.");
    }
    setStudents(result.users.filter((user) => user.role === "Siswa"));
    setClassrooms(result.classrooms);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/Admin/users")
      .then(async (response) => {
        const result = await response.json() as {
          users?: Student[];
          classrooms?: Classroom[];
          message?: string;
        };
        if (!response.ok || !result.users || !result.classrooms) {
          throw new Error(result.message ?? "Data kelas dan siswa gagal dimuat.");
        }
        if (active) {
          setStudents(result.users.filter((user) => user.role === "Siswa"));
          setClassrooms(result.classrooms);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Data gagal dimuat.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const classroomById = useMemo(
    () => new Map(classrooms.map((classroom) => [classroom.id, classroom])),
    [classrooms],
  );
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return students
      .filter((student) => {
        const classroom = student.classroom ? classroomById.get(student.classroom)?.name ?? "" : "";
        const matchesSearch = `${student.name} ${student.email} ${student.nisn ?? ""} ${classroom}`
          .toLocaleLowerCase("id")
          .includes(query);
        return matchesSearch && (statusFilter === "Semua Status" || student.status === statusFilter);
      })
      .sort((left, right) => left.name.localeCompare(right.name, "id"));
  }, [students, search, statusFilter, classroomById]);

  function openCreate() {
    setSelectedStudent(null);
    setForm({ ...emptyForm, classroomId: classrooms.find((item) => item.status === "Aktif")?.id ?? "" });
    setError("");
    setModalOpen(true);
  }

  function openEdit(student: Student) {
    setSelectedStudent(student);
    setForm({
      name: student.name,
      email: student.email,
      nisn: student.nisn ?? "",
      password: "",
      classroomId: student.classroom ?? "",
      status: student.status,
    });
    setError("");
    setModalOpen(true);
  }

  async function saveStudent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/Admin/users", {
        method: selectedStudent ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          selectedStudent
            ? {
                userId: selectedStudent._id,
                name: form.name,
                email: form.email,
                nisn: form.nisn,
                status: form.status,
                classroomId: form.classroomId || null,
              }
            : {
                name: form.name,
                email: form.email,
                password: form.password,
                role: "Siswa",
                nisn: form.nisn,
                ...(form.classroomId ? { classroom: form.classroomId } : {}),
              },
        ),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? "Data siswa gagal disimpan.");
      await loadData();
      setModalOpen(false);
      setNotice(result.message ?? "Data siswa berhasil disimpan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data siswa gagal disimpan.");
    } finally {
      setIsSaving(false);
    }
  }

  async function deactivateStudent(student: Student) {
    if (!window.confirm(`Nonaktifkan akun ${student.name}? Riwayat akademiknya tetap disimpan.`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/Admin/users/${student._id}`, { method: "DELETE" });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? "Akun siswa gagal dinonaktifkan.");
      await loadData();
      setNotice(result.message ?? "Akun siswa dinonaktifkan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun siswa gagal dinonaktifkan.");
    }
  }

  const classCounts = useMemo(
    () => new Map(classrooms.map((classroom) => [
      classroom.id,
      students.filter((student) => student.classroom === classroom.id && student.status === "Aktif").length,
    ])),
    [classrooms, students],
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[18px] font-medium text-[#4d4d4d]">Dashboard &gt; Kelas &amp; Siswa</p>
          <h1 className="mt-3 text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px]">Kelola Kelas &amp; Siswa</h1>
          <p className="mt-2 text-sm text-[#626c65]">Data siswa tersimpan di database sekolah. Akun yang dinonaktifkan tetap menyimpan riwayat akademiknya.</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-[#2f8d51] px-5 py-3 font-semibold text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]">
          <Plus size={18} /> Tambah Siswa
        </button>
      </div>

      {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p> : null}

      <div className="mt-8 grid min-w-0 gap-6 2xl:grid-cols-[0.9fr_1.1fr]">
        <section className="space-y-4">
          <h2 className="text-2xl font-black text-[#1b1b1b]">Ikhtisar Kelas</h2>
          {classrooms.map((classroom) => (
            <article key={classroom.id} className="rounded-2xl border border-[#d7ddd8] bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-2xl font-black text-[#1b1b1b]">{classroom.name}</h3>
                <span className="rounded-full bg-[#edf5ef] px-3 py-1 text-xs font-semibold text-[#2d8a4f]">
                  {classCounts.get(classroom.id) ?? 0} siswa aktif
                </span>
              </div>
              <p className="mt-2 text-sm text-[#626c65]">Tahun ajaran {classroom.academicYear} · {classroom.status}</p>
            </article>
          ))}
          {!classrooms.length && !isLoading ? (
            <p className="rounded-xl border border-dashed border-[#d7ddd8] bg-white p-6 text-sm text-[#626c65]">Belum ada data kelas. Buat kelas melalui modul Kelas Mengajar atau jadwal Admin.</p>
          ) : null}
        </section>

        <section className="min-w-0 rounded-2xl border border-[#d7ddd8] bg-[#f7f8f7] p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={17} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Cari nama, NISN, email, atau kelas" className="h-11 w-full rounded-lg border border-[#d7ddd8] bg-white pl-10 pr-3 text-sm outline-none focus:border-[#2f8d51]" />
            </label>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter status siswa" className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3 text-sm">
              <option>Semua Status</option><option>Aktif</option><option>Tidak Aktif</option>
            </select>
            <span className="inline-flex items-center gap-2 rounded-lg border border-[#d7ddd8] bg-white px-3 py-2 text-xs text-[#4d4d4d]"><ArrowUpDown size={14} /> Nama A–Z</span>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-[#d7ddd8] bg-white">
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-[#f2f4f2] text-xs font-semibold uppercase tracking-wide text-[#5a5a5a]">
                <tr><th className="px-4 py-3">Nama Siswa</th><th className="px-4 py-3">NISN</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Aksi</th></tr>
              </thead>
              <tbody>
                {isLoading ? <tr><td colSpan={5} className="px-4 py-8 text-center text-sm">Memuat data...</td></tr> : null}
                {!isLoading && filteredStudents.map((student) => (
                  <tr key={student._id} className="border-t border-[#e5e7e6]">
                    <td className="px-4 py-3"><p className="font-medium text-[#1b1b1b]">{student.name}</p><p className="text-xs text-[#737b75]">{student.email}</p></td>
                    <td className="px-4 py-3 text-sm text-[#4d4d4d]">{student.nisn ?? "-"}</td>
                    <td className="px-4 py-3 text-sm text-[#4d4d4d]">{student.classroom ? classroomById.get(student.classroom)?.name ?? "Kelas tidak tersedia" : "Belum ditempatkan"}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${student.status === "Aktif" ? "bg-[#dff7e8] text-[#2d8a4f]" : "bg-[#f2f2f2] text-[#5d5d5d]"}`}>{student.status}</span></td>
                    <td className="px-4 py-3"><div className="flex justify-end gap-2">
                      <button type="button" onClick={() => openEdit(student)} aria-label={`Ubah ${student.name}`} className="rounded-md border border-[#d7ddd8] bg-[#f0f4f1] p-2 text-[#2f8d51]"><Pencil size={15} /></button>
                      {student.status === "Aktif" ? <button type="button" onClick={() => void deactivateStudent(student)} aria-label={`Nonaktifkan ${student.name}`} className="rounded-md border border-red-100 bg-white p-2 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button> : null}
                    </div></td>
                  </tr>
                ))}
                {!isLoading && !filteredStudents.length ? <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-[#737b75]">Siswa tidak ditemukan.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <p className="mt-3 inline-flex items-center gap-2 text-xs text-[#626c65]"><Users size={14} /> {filteredStudents.length} siswa ditampilkan dari database.</p>
        </section>
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="student-form-title" className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="student-form-title" className="text-xl font-bold">{selectedStudent ? "Ubah Data Siswa" : "Tambah Siswa"}</h2><p className="mt-1 text-sm text-[#737b75]">Perubahan akun diproses dan divalidasi oleh server.</p></div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Tutup form" className="rounded-lg p-2 text-[#737b75] hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={saveStudent} className="mt-5 space-y-3">
              <label className="block text-sm font-medium">Nama<input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
              <label className="block text-sm font-medium">Email<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
              <label className="block text-sm font-medium">NISN<input required maxLength={50} value={form.nisn} onChange={(event) => setForm({ ...form, nisn: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
              <label className="block text-sm font-medium">Kelas<select value={form.classroomId} onChange={(event) => setForm({ ...form, classroomId: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] bg-white px-3"><option value="">Belum ditempatkan</option>{classrooms.filter((item) => item.status === "Aktif").map((item) => <option key={item.id} value={item.id}>{item.name} · {item.academicYear}</option>)}</select></label>
              {selectedStudent ? (
                <label className="block text-sm font-medium">Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Student["status"] })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] bg-white px-3"><option>Aktif</option><option>Tidak Aktif</option></select></label>
              ) : (
                <label className="block text-sm font-medium">Kata sandi awal (minimal 12 karakter)<input required type="password" minLength={12} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
              )}
              {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
              <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#d7ddd8] px-4 py-2 text-sm">Batal</button><button type="submit" disabled={isSaving} className="rounded-lg bg-[#2f8d51] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
