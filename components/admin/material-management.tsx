"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpenText,
  Download,
  FileAudio,
  FileText,
  Film,
  Plus,
  Presentation,
  Search,
  Trash2,
  X,
} from "lucide-react";

type MaterialFileType = "PDF" | "Video" | "Slide" | "Audio";
type MaterialStatus = "Draft" | "Aktif";
type SortOrder = "Terbaru" | "Judul A-Z";

interface MaterialItem {
  id: string;
  title: string;
  description: string;
  subjectId: string;
  subject: string;
  teacherId: string;
  teacher: string;
  classroomId: string;
  classroom: string;
  fileType: MaterialFileType;
  fileUrl: string;
  durationMinutes: number | null;
  status: MaterialStatus;
  createdAt: string;
}

interface MaterialOptions {
  classrooms: { id: string; name: string; academicYear: string }[];
  subjects: { id: string; name: string }[];
  teachers: { id: string; name: string }[];
}

interface MaterialForm {
  title: string;
  description: string;
  subject: string;
  teacher: string;
  classroom: string;
  fileType: MaterialFileType;
  fileUrl: string;
  durationMinutes: string;
  status: MaterialStatus;
}

const fileTypes: MaterialFileType[] = ["PDF", "Video", "Slide", "Audio"];
const emptyForm: MaterialForm = {
  title: "",
  description: "",
  subject: "",
  teacher: "",
  classroom: "",
  fileType: "PDF",
  fileUrl: "",
  durationMinutes: "",
  status: "Aktif",
};

function MaterialIcon({ type, size = 20 }: { type: MaterialFileType; size?: number }) {
  if (type === "PDF") return <FileText size={size} />;
  if (type === "Video") return <Film size={size} />;
  if (type === "Slide") return <Presentation size={size} />;
  return <FileAudio size={size} />;
}

function fileTypeColor(type: MaterialFileType) {
  if (type === "PDF") return "bg-blue-100 text-blue-700";
  if (type === "Video") return "bg-lime-100 text-lime-800";
  if (type === "Slide") return "bg-violet-100 text-violet-700";
  return "bg-amber-100 text-amber-800";
}

export function MaterialManagement() {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [options, setOptions] = useState<MaterialOptions>({
    classrooms: [],
    subjects: [],
    teachers: [],
  });
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("Semua");
  const [fileTypeFilter, setFileTypeFilter] = useState("Semua");
  const [sortOrder, setSortOrder] = useState<SortOrder>("Terbaru");
  const [form, setForm] = useState(emptyForm);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadMaterials() {
    const response = await fetch("/api/Admin/materi");
    const data = (await response.json()) as {
      materials?: MaterialItem[];
      options?: MaterialOptions;
      message?: string;
    };
    if (!response.ok || !data.materials || !data.options) {
      throw new Error(data.message ?? "Materi gagal dimuat.");
    }
    setMaterials(data.materials);
    setOptions(data.options);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/Admin/materi")
      .then(async (response) => {
        const data = (await response.json()) as {
          materials?: MaterialItem[];
          options?: MaterialOptions;
          message?: string;
        };
        if (!response.ok || !data.materials || !data.options) {
          throw new Error(data.message ?? "Materi gagal dimuat.");
        }
        if (active) {
          setMaterials(data.materials);
          setOptions(data.options);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Materi gagal dimuat.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const visibleMaterials = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    const filtered = materials.filter((material) => {
      const matchesSubject = subjectFilter === "Semua" || material.subjectId === subjectFilter;
      const matchesType = fileTypeFilter === "Semua" || material.fileType === fileTypeFilter;
      const matchesSearch = [
        material.title,
        material.description,
        material.subject,
        material.teacher,
        material.classroom,
      ].some((value) => value.toLocaleLowerCase("id").includes(query));
      return matchesSubject && matchesType && matchesSearch;
    });

    if (sortOrder === "Judul A-Z") {
      return filtered.sort((first, second) => first.title.localeCompare(second.title, "id"));
    }
    return filtered.sort(
      (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
    );
  }, [fileTypeFilter, materials, search, sortOrder, subjectFilter]);

  async function createMaterial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const response = await fetch("/api/Admin/materi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          classroom: form.classroom || undefined,
          durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : undefined,
        }),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Materi gagal disimpan.");
      }

      await loadMaterials();
      setForm(emptyForm);
      setIsFormOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Materi gagal disimpan.");
    } finally {
      setIsSaving(false);
    }
  }

  async function updateStatus(material: MaterialItem) {
    const status: MaterialStatus = material.status === "Aktif" ? "Draft" : "Aktif";
    setError("");
    try {
      const response = await fetch(`/api/Admin/materi/${material.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Status materi gagal diperbarui.");
      }
      setMaterials((current) =>
        current.map((item) => (item.id === material.id ? { ...item, status } : item)),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Status materi gagal diperbarui.");
    }
  }

  async function deleteMaterial(material: MaterialItem) {
    if (!window.confirm(`Hapus materi "${material.title}"?`)) return;

    setError("");
    try {
      const response = await fetch(`/api/Admin/materi/${material.id}`, { method: "DELETE" });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Materi gagal dihapus.");
      }
      setMaterials((current) => current.filter((item) => item.id !== material.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Materi gagal dihapus.");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#514882]">Portal Akademik</p>
          <h1 className="mt-2 text-3xl font-black leading-tight text-[#24213a] xl:text-[42px]">
            Materi Pembelajaran
          </h1>
          <p className="mt-2 text-base text-[#615d70]">
            Kelola modul belajar dan sumber belajar untuk siswa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError("");
            setIsFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#382878] px-5 py-3 font-semibold text-white shadow-[0_10px_20px_rgba(56,40,120,0.2)]"
        >
          <Plus size={18} />
          Tambah Materi
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {isFormOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="material-form-title"
            className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 id="material-form-title" className="text-2xl font-bold text-[#24213a]">
                Tambah Materi
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Tutup formulir"
                className="rounded-lg p-2 text-[#615d70] hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {options.subjects.length === 0 || options.teachers.length === 0 ? (
              <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                Tambahkan mata pelajaran dan akun guru aktif terlebih dahulu.
              </p>
            ) : (
              <form onSubmit={createMaterial} className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium text-[#333] sm:col-span-2">
                  Judul materi
                  <input
                    required
                    minLength={3}
                    maxLength={150}
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7d2e8] px-3"
                    placeholder="Contoh: Turunan Fungsi"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333] sm:col-span-2">
                  Deskripsi
                  <textarea
                    required
                    maxLength={3000}
                    rows={3}
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                    className="rounded-lg border border-[#d7d2e8] px-3 py-2"
                    placeholder="Ringkasan materi pembelajaran"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Mata pelajaran
                  <select
                    required
                    value={form.subject}
                    onChange={(event) => setForm({ ...form, subject: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7d2e8] bg-white px-3"
                  >
                    <option value="">Pilih mata pelajaran</option>
                    {options.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>{subject.name}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Guru
                  <select
                    required
                    value={form.teacher}
                    onChange={(event) => setForm({ ...form, teacher: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7d2e8] bg-white px-3"
                  >
                    <option value="">Pilih guru</option>
                    {options.teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Kelas
                  <select
                    value={form.classroom}
                    onChange={(event) => setForm({ ...form, classroom: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7d2e8] bg-white px-3"
                  >
                    <option value="">Semua kelas</option>
                    {options.classrooms.map((classroom) => (
                      <option key={classroom.id} value={classroom.id}>
                        {classroom.name} ({classroom.academicYear})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Tipe berkas
                  <select
                    value={form.fileType}
                    onChange={(event) => {
                      if (fileTypes.includes(event.target.value as MaterialFileType)) {
                        setForm({ ...form, fileType: event.target.value as MaterialFileType });
                      }
                    }}
                    className="h-11 rounded-lg border border-[#d7d2e8] bg-white px-3"
                  >
                    {fileTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333] sm:col-span-2">
                  Tautan berkas (HTTP/HTTPS)
                  <input
                    required
                    type="url"
                    value={form.fileUrl}
                    onChange={(event) => setForm({ ...form, fileUrl: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7d2e8] px-3"
                    placeholder="https://..."
                  />
                  <span className="text-xs font-normal text-[#706c7d]">
                    Simpan berkas di penyimpanan Anda, lalu tempelkan tautannya di sini.
                  </span>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Durasi (menit, opsional)
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={form.durationMinutes}
                    onChange={(event) => setForm({ ...form, durationMinutes: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7d2e8] px-3"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Status publikasi
                  <select
                    value={form.status}
                    onChange={(event) => setForm({ ...form, status: event.target.value as MaterialStatus })}
                    className="h-11 rounded-lg border border-[#d7d2e8] bg-white px-3"
                  >
                    <option value="Aktif">Terbit</option>
                    <option value="Draft">Draft</option>
                  </select>
                </label>
                <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="rounded-xl border border-[#d7d2e8] px-4 py-2.5 font-semibold text-[#333]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl bg-[#382878] px-5 py-2.5 font-semibold text-white disabled:opacity-60"
                  >
                    {isSaving ? "Menyimpan..." : "Simpan Materi"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : null}

      <div className="mt-8 grid gap-5 xl:grid-cols-[270px_1fr]">
        <aside className="h-fit rounded-2xl border border-[#e2dff0] bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-[#382878]">Filter Materi</h2>
          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#615d70]">Mata Pelajaran</h3>
            <div className="mt-3 space-y-2.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#343047]">
                <input
                  type="radio"
                  name="subject"
                  checked={subjectFilter === "Semua"}
                  onChange={() => setSubjectFilter("Semua")}
                  className="accent-[#382878]"
                />
                Semua Pelajaran
              </label>
              {options.subjects.map((subject) => (
                <label key={subject.id} className="flex cursor-pointer items-center gap-2.5 text-sm text-[#343047]">
                  <input
                    type="radio"
                    name="subject"
                    checked={subjectFilter === subject.id}
                    onChange={() => setSubjectFilter(subject.id)}
                    className="accent-[#382878]"
                  />
                  {subject.name}
                </label>
              ))}
            </div>
          </div>
          <div className="mt-6">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#615d70]">Tipe Berkas</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {["Semua", ...fileTypes].map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFileTypeFilter(type)}
                  aria-pressed={fileTypeFilter === type}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    fileTypeFilter === type
                      ? "bg-[#382878] text-white"
                      : "bg-[#efedf5] text-[#514d62]"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
          <label className="mt-6 grid gap-2 text-xs font-bold uppercase tracking-wide text-[#615d70]">
            Urutkan
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              className="h-10 rounded-lg border border-[#d7d2e8] bg-[#faf9ff] px-3 text-sm font-medium normal-case tracking-normal text-[#343047]"
            >
              <option value="Terbaru">Terbaru</option>
              <option value="Judul A-Z">Judul A-Z</option>
            </select>
          </label>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#24213a]">Daftar Materi</h2>
              <p className="mt-1 text-sm text-[#706c7d]">
                {visibleMaterials.length} materi · {materials.filter((item) => item.status === "Aktif").length} terbit
              </p>
            </div>
            <div className="relative w-full max-w-[360px]">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={17} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari materi, tugas, atau file..."
                className="h-11 w-full rounded-full border border-[#d7d2e8] bg-white pl-11 pr-4 text-sm focus:outline-none"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="mt-5 rounded-xl border border-[#e2dff0] bg-white p-8 text-center text-[#706c7d]">
              Memuat materi...
            </div>
          ) : visibleMaterials.length === 0 ? (
            <div className="mt-5 rounded-xl border border-[#e2dff0] bg-white p-8 text-center text-[#706c7d]">
              {materials.length === 0 ? "Belum ada materi. Tambahkan materi pertama." : "Materi tidak ditemukan."}
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {visibleMaterials.map((material, index) => (
                <article
                  key={material.id}
                  className="overflow-hidden rounded-2xl border border-[#e2dff0] bg-white shadow-sm"
                >
                  <div className={`relative flex h-28 items-start justify-between p-4 ${
                    index % 3 === 0
                      ? "bg-gradient-to-br from-blue-100 to-violet-100"
                      : index % 3 === 1
                        ? "bg-gradient-to-br from-lime-100 to-emerald-50"
                        : "bg-gradient-to-br from-violet-100 to-fuchsia-50"
                  }`}>
                    <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-[#514d62]">
                      {material.subject}
                    </span>
                    <span className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/80 ${fileTypeColor(material.fileType)}`}>
                      <MaterialIcon type={material.fileType} />
                    </span>
                    <span className={`absolute bottom-4 left-1/2 h-1 w-12 -translate-x-1/2 rounded ${
                      index % 3 === 1 ? "bg-lime-300" : "bg-violet-300"
                    }`} />
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 min-h-12 text-lg font-bold leading-6 text-[#27243a]">
                        {material.title}
                      </h3>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${
                        material.status === "Aktif"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}>
                        {material.status === "Aktif" ? "TERBIT" : "DRAFT"}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-3 min-h-[60px] text-sm leading-5 text-[#615d70]">
                      {material.description}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#eeeaf6] pt-3">
                      <div className="min-w-0 text-xs text-[#615d70]">
                        <div className="truncate font-medium text-[#343047]">{material.teacher}</div>
                        <div className="mt-0.5 truncate">{material.classroom}</div>
                      </div>
                      <span className="shrink-0 text-xs text-[#615d70]">
                        {material.durationMinutes ? `${material.durationMinutes} menit` : material.fileType}
                      </span>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <a
                        href={material.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#382878] px-3 py-2 text-sm font-semibold text-white hover:bg-[#2e2066]"
                      >
                        {material.fileType === "PDF" ? <Download size={15} /> : <BookOpenText size={15} />}
                        Buka Materi
                      </a>
                      <button
                        type="button"
                        onClick={() => void updateStatus(material)}
                        aria-label={material.status === "Aktif" ? "Jadikan draft" : "Terbitkan materi"}
                        title={material.status === "Aktif" ? "Jadikan draft" : "Terbitkan materi"}
                        className="rounded-lg border border-[#d7d2e8] p-2 text-[#514d62] hover:bg-[#f5f2ff]"
                      >
                        <BookOpenText size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteMaterial(material)}
                        aria-label={`Hapus materi ${material.title}`}
                        className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
