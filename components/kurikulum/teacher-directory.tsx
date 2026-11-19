"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Eye, Filter, Pencil, Plus, Search, Users, GraduationCap, BookOpenCheck } from "lucide-react";

type Teacher = {
  id: string;
  name: string;
  email: string;
  nip: string;
  status: "Aktif" | "Tidak Aktif";
  subjects: { id: string; name: string; category: string }[];
  classrooms: string[];
};

type TeacherForm = {
  name: string;
  email: string;
  nip: string;
  password: string;
  status: "Aktif" | "Tidak Aktif";
};

type TeacherDirectoryProps = {
  teachers: Teacher[];
  subjectOptions: { id: string; name: string; category: string }[];
  stats: { totalTeachers: number; activeClasses: number; recordedGrades: number };
};

const emptyForm: TeacherForm = {
  name: "",
  email: "",
  nip: "",
  password: "",
  status: "Aktif",
};

export function TeacherDirectory({ teachers, subjectOptions, stats }: TeacherDirectoryProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<"create" | "edit" | "view" | null>(null);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [form, setForm] = useState<TeacherForm>(emptyForm);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const pageSize = 6;

  const departments = useMemo(
    () => [...new Set(subjectOptions.map((subject) => subject.category))].sort(),
    [subjectOptions],
  );
  const filteredTeachers = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("id-ID");
    return teachers.filter((teacher) => {
      const matchesSearch = !normalizedSearch || [
        teacher.name,
        teacher.email,
        teacher.nip,
      ].some((value) => value.toLocaleLowerCase("id-ID").includes(normalizedSearch));
      const matchesSubject = !subjectFilter || teacher.subjects.some((subject) => subject.id === subjectFilter);
      const matchesDepartment = !departmentFilter ||
        teacher.subjects.some((subject) => subject.category === departmentFilter);
      return matchesSearch && matchesSubject && matchesDepartment;
    });
  }, [teachers, search, subjectFilter, departmentFilter]);
  const pageCount = Math.max(1, Math.ceil(filteredTeachers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleTeachers = filteredTeachers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openCreate = () => {
    setSelectedTeacher(null);
    setForm(emptyForm);
    setErrorMessage("");
    setModal("create");
  };

  const openEdit = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setForm({
      name: teacher.name,
      email: teacher.email,
      nip: teacher.nip,
      password: "",
      status: teacher.status,
    });
    setErrorMessage("");
    setModal("edit");
  };

  const openView = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setModal("view");
  };

  const saveTeacher = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setIsSaving(true);
    try {
      const response = await fetch(
        modal === "edit" && selectedTeacher
          ? `/api/Kurikulum/guru/${selectedTeacher.id}`
          : "/api/Kurikulum/guru",
        {
          method: modal === "edit" ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            modal === "edit"
              ? { name: form.name, email: form.email, nip: form.nip, status: form.status }
              : { name: form.name, email: form.email, nip: form.nip, password: form.password },
          ),
        },
      );
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        setErrorMessage(result.message ?? "Data guru gagal disimpan.");
        return;
      }

      setModal(null);
      router.refresh();
    } catch (error) {
      console.error("Gagal menyimpan data guru:", error);
      setErrorMessage("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsSaving(false);
    }
  };

  const exportCsv = () => {
    const escapeCell = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const rows = [
      ["Nama", "NIP", "Email", "Mata Pelajaran", "Kelas", "Status"],
      ...filteredTeachers.map((teacher) => [
        teacher.name,
        teacher.nip,
        teacher.email,
        teacher.subjects.map((subject) => subject.name).join(", "),
        teacher.classrooms.join(", "),
        teacher.status,
      ]),
    ];
    const csv = rows.map((row) => row.map(escapeCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "daftar-guru.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const updateFilter = (setter: (value: string) => void, value: string) => {
    setter(value);
    setPage(1);
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#716d82]">Portal Kurikulum</p>
          <h1 className="mt-1 text-3xl font-bold text-[#2a1591]">Daftar Guru</h1>
          <p className="mt-1 text-sm text-[#716d82]">Kelola dan pantau data tenaga pengajar.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3210bd] px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(50,16,189,0.2)] hover:bg-[#28109a]"
        >
          <Plus size={17} /> Tambah Guru
        </button>
      </div>

      <section className="mt-5 grid gap-3 md:grid-cols-3">
        {[
          { label: "Total Guru", value: stats.totalTeachers, icon: Users },
          { label: "Kelas Aktif", value: stats.activeClasses, icon: GraduationCap },
          { label: "Nilai Tercatat", value: stats.recordedGrades.toLocaleString("id-ID"), icon: BookOpenCheck },
        ].map(({ label, value, icon: Icon }) => (
          <article key={label} className="flex items-center gap-3 rounded-xl border border-[#eae7f4] bg-white p-4">
            <span className="rounded-xl bg-[#eeeaff] p-3 text-[#4022c4]"><Icon size={20} /></span>
            <div>
              <p className="text-xs text-[#716d82]">{label}</p>
              <p className="mt-0.5 text-2xl font-bold text-[#25135f]">{value}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="mt-5 overflow-hidden rounded-xl border border-[#dcd9e9] bg-white">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-[#e9e7f0] p-4">
          <label className="relative min-w-[220px] flex-1 sm:max-w-[320px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#89859a]" size={16} />
            <input
              type="search"
              value={search}
              onChange={(event) => updateFilter(setSearch, event.target.value)}
              placeholder="Cari nama, email, atau NIP..."
              aria-label="Cari guru"
              className="h-10 w-full rounded-lg border border-[#dedbe9] pl-9 pr-3 text-sm text-[#29263b] placeholder:text-[#9692a4]"
            />
          </label>
          <select
            value={subjectFilter}
            onChange={(event) => updateFilter(setSubjectFilter, event.target.value)}
            aria-label="Filter mata pelajaran"
            className="h-10 min-w-36 rounded-lg border border-[#dedbe9] bg-white px-3 text-xs text-[#514c65]"
          >
            <option value="">Semua Mapel</option>
            {subjectOptions.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </select>
          <select
            value={departmentFilter}
            onChange={(event) => updateFilter(setDepartmentFilter, event.target.value)}
            aria-label="Filter departemen"
            className="h-10 min-w-36 rounded-lg border border-[#dedbe9] bg-white px-3 text-xs text-[#514c65]"
          >
            <option value="">Semua Departemen</option>
            {departments.map((department) => <option key={department} value={department}>{department}</option>)}
          </select>
          <button
            type="button"
            onClick={() => {
              updateFilter(setSubjectFilter, "");
              updateFilter(setDepartmentFilter, "");
              updateFilter(setSearch, "");
            }}
            title="Reset filter"
            aria-label="Reset filter"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#dedbe9] text-[#514c65] hover:bg-[#f5f3fc]"
          >
            <Filter size={16} />
          </button>
          <button
            type="button"
            onClick={exportCsv}
            title="Unduh CSV"
            aria-label="Unduh daftar guru sebagai CSV"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#dedbe9] text-[#514c65] hover:bg-[#f5f3fc]"
          >
            <Download size={16} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-[#f7f7fc] text-[10px] font-semibold uppercase tracking-wide text-[#6e6a7e]">
              <tr>
                <th className="px-4 py-3">Nama Guru</th>
                <th className="px-4 py-3">Keahlian Mapel</th>
                <th className="px-4 py-3">Kelas Diampu</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visibleTeachers.map((teacher) => (
                <tr key={teacher.id} className="border-t border-[#e9e7f0] align-middle">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8e2ff] text-xs font-bold text-[#4022c4]">
                        {teacher.name.split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#29263b]">{teacher.name}</p>
                        <p className="text-[10px] text-[#858194]">NIP: {teacher.nip || "-"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex max-w-[260px] flex-wrap gap-1">
                      {teacher.subjects.length ? teacher.subjects.slice(0, 3).map((subject) => (
                        <span key={subject.id} className="rounded-full border border-[#ded7ff] bg-[#f2efff] px-2 py-1 text-[10px] text-[#4824ba]">
                          {subject.name}
                        </span>
                      )) : <span className="text-xs text-[#89859a]">Belum ditetapkan</span>}
                      {teacher.subjects.length > 3 && (
                        <span className="rounded-full bg-[#f3f2f7] px-2 py-1 text-[10px] text-[#6e6a7e]">
                          +{teacher.subjects.length - 3}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="max-w-[200px] px-4 py-3 text-xs text-[#514c65]">
                    <span className="line-clamp-2">
                      {teacher.classrooms.length ? teacher.classrooms.join(", ") : "Belum ditetapkan"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      teacher.status === "Aktif"
                        ? "bg-[#ddf8e8] text-[#178342]"
                        : "bg-[#fff0e0] text-[#a75a10]"
                    }`}>
                      <span aria-hidden="true">● </span>{teacher.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => openView(teacher)}
                        aria-label={`Lihat ${teacher.name}`}
                        className="rounded-md p-2 text-[#3210bd] hover:bg-[#f0edff]"
                      >
                        <Eye size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(teacher)}
                        aria-label={`Ubah ${teacher.name}`}
                        className="rounded-md p-2 text-[#514c65] hover:bg-[#f0edff]"
                      >
                        <Pencil size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!visibleTeachers.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-[#89859a]">
                    Guru tidak ditemukan. Coba ubah kata pencarian atau filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e9e7f0] px-4 py-3">
          <p className="text-xs text-[#716d82]">
            Menampilkan {visibleTeachers.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredTeachers.length)} dari {filteredTeachers.length} guru
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
              className="rounded-lg border border-[#dedbe9] px-3 py-1.5 text-xs text-[#514c65] disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span className="text-xs text-[#514c65]">Halaman {currentPage} dari {pageCount}</span>
            <button
              type="button"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
              className="rounded-lg border border-[#dedbe9] px-3 py-1.5 text-xs text-[#514c65] disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </footer>
      </section>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17102f]/45 px-4 py-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSaving) setModal(null);
          }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="teacher-dialog-title" className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="teacher-dialog-title" className="text-xl font-bold text-[#25135f]">
                  {modal === "create" ? "Tambah Guru" : modal === "edit" ? "Ubah Data Guru" : "Detail Guru"}
                </h2>
                <p className="mt-1 text-sm text-[#716d82]">
                  {modal === "view" ? "Informasi akun dan penugasan guru." : "Data tersimpan pada koleksi pengguna MongoDB."}
                </p>
              </div>
              <button type="button" onClick={() => setModal(null)} disabled={isSaving} aria-label="Tutup" className="rounded-lg px-2 py-1 text-xl text-[#716d82] hover:bg-[#f4f2fa]">×</button>
            </div>

            {modal === "view" && selectedTeacher ? (
              <dl className="mt-5 space-y-4 text-sm">
                <div><dt className="text-xs text-[#89859a]">Nama</dt><dd className="mt-1 font-medium text-[#29263b]">{selectedTeacher.name}</dd></div>
                <div><dt className="text-xs text-[#89859a]">Email</dt><dd className="mt-1 break-all font-medium text-[#29263b]">{selectedTeacher.email}</dd></div>
                <div><dt className="text-xs text-[#89859a]">NIP</dt><dd className="mt-1 font-medium text-[#29263b]">{selectedTeacher.nip || "-"}</dd></div>
                <div><dt className="text-xs text-[#89859a]">Mata Pelajaran</dt><dd className="mt-1 font-medium text-[#29263b]">{selectedTeacher.subjects.map((subject) => subject.name).join(", ") || "Belum ditetapkan"}</dd></div>
                <div><dt className="text-xs text-[#89859a]">Kelas</dt><dd className="mt-1 font-medium text-[#29263b]">{selectedTeacher.classrooms.join(", ") || "Belum ditetapkan"}</dd></div>
                <div><dt className="text-xs text-[#89859a]">Status</dt><dd className="mt-1 font-medium text-[#29263b]">{selectedTeacher.status}</dd></div>
                <button type="button" onClick={() => setModal(null)} className="mt-2 rounded-lg bg-[#3210bd] px-4 py-2 text-sm font-semibold text-white">Tutup</button>
              </dl>
            ) : (
              <form className="mt-5 space-y-4" onSubmit={saveTeacher}>
                <label className="block text-sm font-medium text-[#514c65]">
                  Nama lengkap
                  <input
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    required minLength={2} maxLength={100}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#dedbe9] px-3 text-sm text-[#29263b]"
                  />
                </label>
                <label className="block text-sm font-medium text-[#514c65]">
                  Email
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    required
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#dedbe9] px-3 text-sm text-[#29263b]"
                  />
                </label>
                <label className="block text-sm font-medium text-[#514c65]">
                  NIP
                  <input
                    value={form.nip}
                    onChange={(event) => setForm({ ...form, nip: event.target.value })}
                    required maxLength={50}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#dedbe9] px-3 text-sm text-[#29263b]"
                  />
                </label>
                {modal === "create" ? (
                  <label className="block text-sm font-medium text-[#514c65]">
                    Kata sandi awal (minimal 12 karakter)
                    <input
                      type="password"
                      value={form.password}
                      onChange={(event) => setForm({ ...form, password: event.target.value })}
                      required minLength={12} autoComplete="new-password"
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#dedbe9] px-3 text-sm text-[#29263b]"
                    />
                  </label>
                ) : (
                  <label className="block text-sm font-medium text-[#514c65]">
                    Status
                    <select
                      value={form.status}
                      onChange={(event) => setForm({ ...form, status: event.target.value as TeacherForm["status"] })}
                      className="mt-1.5 h-11 w-full rounded-lg border border-[#dedbe9] bg-white px-3 text-sm text-[#29263b]"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Tidak Aktif">Tidak Aktif</option>
                    </select>
                  </label>
                )}
                {errorMessage && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage}</p>}
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" disabled={isSaving} onClick={() => setModal(null)} className="rounded-lg border border-[#dedbe9] px-4 py-2 text-sm font-medium text-[#514c65]">Batal</button>
                  <button type="submit" disabled={isSaving} className="rounded-lg bg-[#3210bd] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {isSaving ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
