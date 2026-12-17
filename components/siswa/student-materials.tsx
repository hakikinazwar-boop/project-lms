"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock3,
  FileAudio,
  FileText,
  Film,
  GraduationCap,
  Search,
  Trash2,
  Star,
} from "lucide-react";
import type { StudentMaterialProgressStatus } from "@/models";

type StudentMaterial = {
  id: string;
  title: string;
  description: string;
  subject: string;
  subjectCode: string;
  category: string;
  teacher: string;
  fileType: string;
  fileUrl: string;
  durationMinutes: number | null;
  createdAt: string;
  progress: StudentMaterialProgressStatus;
  bookmarked: boolean;
};

export interface StudentMaterialsData {
  student: string;
  classroom: string;
  academicYear: string;
  materials: StudentMaterial[];
  recentCount: number;
}

type ProgressUpdate = {
  status?: StudentMaterialProgressStatus;
  bookmarked?: boolean;
};

type ProgressResponse = {
  message?: string;
  progress?: {
    status: StudentMaterialProgressStatus;
    bookmarked: boolean;
  };
};

const progressOptions = [
  "Semua Status",
  "Belum Dipelajari",
  "Sedang Dipelajari",
  "Selesai",
] as const;

const mediaIcon = (fileType: string) => {
  if (fileType === "Video") return Film;
  if (fileType === "Audio") return FileAudio;
  return FileText;
};

const shortDate = (value: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }).format(new Date(value));

export function StudentMaterials({ data }: { data: StudentMaterialsData }) {
  const [materials, setMaterials] = useState(data.materials);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua Mata Pelajaran");
  const [selectedStatus, setSelectedStatus] =
    useState<(typeof progressOptions)[number]>("Semua Status");
  const [selectedMedia, setSelectedMedia] = useState("Semua Media");
  const [bookmarksOnly, setBookmarksOnly] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const categories = useMemo(
    () => [...new Set(materials.map((material) => material.category))].sort(),
    [materials],
  );
  const subjectsCount = new Set(materials.map((material) => material.subjectCode || material.subject)).size;
  const completedCount = materials.filter((material) => material.progress === "Selesai").length;
  const progressPercent = materials.length
    ? Math.round((completedCount / materials.length) * 100)
    : 0;
  const bookmarkedCount = materials.filter((material) => material.bookmarked).length;

  const filteredMaterials = useMemo(() => {
    const query = search.trim().toLowerCase();
    return materials.filter((material) => {
      const matchesSearch =
        !query ||
        [material.title, material.description, material.subject, material.teacher]
          .some((value) => value.toLowerCase().includes(query));
      const matchesCategory =
        selectedCategory === "Semua Mata Pelajaran" || material.category === selectedCategory;
      const matchesStatus =
        selectedStatus === "Semua Status" || material.progress === selectedStatus;
      const matchesMedia = selectedMedia === "Semua Media" || material.fileType === selectedMedia;
      const matchesBookmark = !bookmarksOnly || material.bookmarked;
      return matchesSearch && matchesCategory && matchesStatus && matchesMedia && matchesBookmark;
    });
  }, [bookmarksOnly, materials, search, selectedCategory, selectedMedia, selectedStatus]);

  const featuredMaterial = filteredMaterials[0];
  const featuredGroup = featuredMaterial
    ? filteredMaterials.filter(
        (material) =>
          material.subjectCode === featuredMaterial.subjectCode &&
          material.subject === featuredMaterial.subject,
      )
    : [];
  const otherGroups = [...new Set(
    filteredMaterials
      .filter((material) => !featuredGroup.some((featured) => featured.id === material.id))
      .map((material) => material.subjectCode || material.subject),
  )].map((subjectKey) =>
    filteredMaterials.filter(
      (material) => (material.subjectCode || material.subject) === subjectKey,
    ),
  );

  async function updateProgress(id: string, update: ProgressUpdate) {
    setUpdatingId(id);
    setErrorMessage("");
    try {
      const response = await fetch(`/api/Siswa/materi/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      const result: ProgressResponse = await response.json();
      if (!response.ok || !result.progress) {
        throw new Error(result.message ?? "Progres materi tidak dapat disimpan.");
      }

      setMaterials((current) =>
        current.map((material) =>
          material.id === id
            ? {
                ...material,
                progress: result.progress!.status,
                bookmarked: result.progress!.bookmarked,
              }
            : material,
        ),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Tidak dapat menghubungi server.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function deleteProgress(material: StudentMaterial) {
    if (!window.confirm(`Hapus progres dan bookmark untuk "${material.title}"?`)) return;
    setUpdatingId(material.id);
    setErrorMessage("");
    try {
      const response = await fetch(`/api/Siswa/materi/${material.id}`, { method: "DELETE" });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        throw new Error(result.message ?? "Progres materi tidak dapat dihapus.");
      }
      setMaterials((current) =>
        current.map((item) =>
          item.id === material.id
            ? { ...item, progress: "Belum Dipelajari", bookmarked: false }
            : item,
        ),
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Tidak dapat menghubungi server.");
    } finally {
      setUpdatingId(null);
    }
  }

  function renderMaterialRow(material: StudentMaterial, index: number) {
    const Icon = mediaIcon(material.fileType);
    const isComplete = material.progress === "Selesai";
    return (
      <article
        key={material.id}
        className="flex flex-col gap-3 border-t border-[#e9e9f2] py-3 first:border-t-0 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="w-12 shrink-0 rounded-lg bg-[#f0f1f8] px-2 py-2 text-center">
            <p className="text-[9px] font-semibold uppercase text-[#77788b]">Modul</p>
            <p className="text-sm font-bold text-[#3d4266]">{String(index + 1).padStart(2, "0")}</p>
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-[#252a3d]">{material.title}</h3>
            <p className="mt-1 truncate text-xs text-[#73778a]">
              {material.teacher} · {material.fileType} · {shortDate(material.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          <a
            href={material.fileUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e4ed] px-3 py-2 text-xs font-semibold text-[#30364e] hover:bg-[#f7f8fc]"
          >
            <Icon size={14} /> Buka Materi
          </a>
          <button
            type="button"
            aria-label={material.bookmarked ? "Hapus bookmark materi" : "Simpan materi"}
            onClick={() =>
              updateProgress(material.id, { bookmarked: !material.bookmarked })
            }
            disabled={updatingId === material.id}
            className="rounded-lg border border-[#e2e4ed] p-2 text-[#46506b] hover:bg-[#f7f8fc] disabled:opacity-60"
          >
            <Bookmark
              size={15}
              fill={material.bookmarked ? "currentColor" : "none"}
            />
          </button>
          {(material.bookmarked || material.progress !== "Belum Dipelajari") && (
            <button
              type="button"
              aria-label={`Hapus progres materi ${material.title}`}
              onClick={() => void deleteProgress(material)}
              disabled={updatingId === material.id}
              title="Hapus progres dan bookmark"
              className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              updateProgress(material.id, {
                status:
                  material.progress === "Belum Dipelajari"
                    ? "Sedang Dipelajari"
                    : "Selesai",
              })
            }
            disabled={updatingId === material.id || isComplete}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60 ${
              isComplete
                ? "bg-[#ddf8eb] text-[#08734f]"
                : "bg-[#eaf7f0] text-[#08734f] hover:bg-[#d8f3e5]"
            }`}
          >
            {isComplete ? <CheckCircle2 size={14} /> : <Circle size={14} />}
            {updatingId === material.id
              ? "Menyimpan..."
              : isComplete
                ? "Selesai"
                : material.progress === "Sedang Dipelajari"
                  ? "Tandai Selesai"
                  : "Mulai Belajar"}
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-5">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#72788a]">
            Portal Vokasi Siswa <span className="px-1 text-[#a2a4b2]">›</span>
            <span className="text-[#08745a]">Materi Pembelajaran</span>
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#173c35] sm:text-3xl">
            Materi Pembelajaran &amp; Modul Praktik
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#70788a]">
            Akses modul praktik, slide presentasi instruktur, video tutorial, dan handout
            pembelajaran untuk kelas {data.classroom}.
          </p>
        </div>
        <div className="min-w-[220px] rounded-xl border border-[#e8e9f2] bg-white p-3.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#52586c]">Target kurikulum</p>
            <span className="text-sm font-bold text-[#08745a]">{progressPercent}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e8e9fa]">
            <div className="h-full rounded-full bg-[#07805e]" style={{ width: `${progressPercent}%` }} />
          </div>
          <p className="mt-1.5 text-[10px] text-[#7b8191]">
            {completedCount} dari {materials.length} materi selesai dipelajari
          </p>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Ringkasan materi">
        <SummaryCard
          label="Mata Pelajaran Aktif"
          value={subjectsCount}
          detail={`${categories.length} kategori materi`}
          icon={<BookOpen size={18} />}
          color="text-[#08745a] bg-[#e6f8ef]"
        />
        <SummaryCard
          label="Total Handout & Jobsheet"
          value={materials.length}
          detail="Modul pembelajaran terdaftar"
          icon={<FileText size={18} />}
          color="text-[#4960a1] bg-[#edf0ff]"
        />
        <SummaryCard
          label="Modul Selesai"
          value={`${completedCount} / ${materials.length}`}
          detail="Progres belajarmu"
          icon={<CheckCircle2 size={18} />}
          color="text-[#08745a] bg-[#e6f8ef]"
        />
        <SummaryCard
          label="Materi Rilis Pekan Ini"
          value={data.recentCount}
          detail="Diperbarui dalam 7 hari terakhir"
          icon={<Clock3 size={18} />}
          color="text-[#ba6924] bg-[#fff3e7]"
        />
      </section>

      <section className="rounded-xl border border-[#e7e8f0] bg-white p-3.5 sm:p-4">
        <div className="grid gap-2 md:grid-cols-[minmax(220px,1fr)_180px_180px_160px]">
          <label className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8b90a0]" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari judul materi, topik bahasan, kode"
              className="h-10 w-full rounded-lg border border-[#e3e5ed] pl-9 pr-3 text-xs outline-none focus:border-[#63ab8f]"
            />
          </label>
          <select
            aria-label="Filter status materi"
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value as (typeof progressOptions)[number])}
            className="h-10 rounded-lg border border-[#e3e5ed] bg-white px-3 text-xs text-[#3d4253]"
          >
            {progressOptions.map((option) => <option key={option}>{option}</option>)}
          </select>
          <select
            aria-label="Filter jenis media"
            value={selectedMedia}
            onChange={(event) => setSelectedMedia(event.target.value)}
            className="h-10 rounded-lg border border-[#e3e5ed] bg-white px-3 text-xs text-[#3d4253]"
          >
            {["Semua Media", "PDF", "Video", "Slide", "Audio"].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
          <select
            aria-label="Tahun ajaran"
            value={data.academicYear}
            disabled
            className="h-10 rounded-lg border border-[#e3e5ed] bg-[#f7f8fb] px-3 text-xs text-[#72788a]"
          >
            <option>{data.academicYear}</option>
          </select>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <CategoryButton
            active={selectedCategory === "Semua Mata Pelajaran" && !bookmarksOnly}
            onClick={() => {
              setSelectedCategory("Semua Mata Pelajaran");
              setBookmarksOnly(false);
            }}
          >
            Semua Mata Pelajaran <span className="opacity-70">{materials.length}</span>
          </CategoryButton>
          {categories.map((category) => (
            <CategoryButton
              key={category}
              active={selectedCategory === category}
              onClick={() => {
                setSelectedCategory(category);
                setBookmarksOnly(false);
              }}
            >
              {category}
            </CategoryButton>
          ))}
          <CategoryButton
            active={bookmarksOnly}
            onClick={() => setBookmarksOnly((current) => !current)}
          >
            <Bookmark size={13} /> Tersimpan <span className="opacity-70">{bookmarkedCount}</span>
          </CategoryButton>
        </div>
      </section>

      {errorMessage ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </p>
      ) : null}

      {featuredMaterial ? (
        <>
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.8fr)]">
            <section className="overflow-hidden rounded-2xl border border-[#e8e9f0] bg-white shadow-sm">
              <div className="bg-gradient-to-r from-[#f0f1ff] to-[#f8f6ff] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap gap-2">
                      <span className="rounded-full bg-[#e3e8ff] px-2.5 py-1 text-[10px] font-bold text-[#45558b]">
                        {featuredMaterial.subjectCode || "MODUL"}
                      </span>
                      <span className="rounded-full bg-[#daf5e8] px-2.5 py-1 text-[10px] font-semibold text-[#08734f]">
                        {featuredMaterial.category}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-[#1f3140]">{featuredMaterial.subject}</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#606b79]">
                      {featuredMaterial.description}
                    </p>
                    <p className="mt-3 text-xs text-[#6d7582]">
                      Pengajar: {featuredMaterial.teacher} · {data.classroom} · {data.academicYear}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl border border-white bg-white/80 p-3 text-center">
                    <p className="text-[10px] font-semibold text-[#697184]">Materi selesai</p>
                    <p className="mt-1 text-xl font-bold text-[#08745a]">{progressPercent}%</p>
                    <div className="mt-2 h-1.5 w-24 overflow-hidden rounded-full bg-[#e4e6f5]">
                      <div className="h-full bg-[#07805e]" style={{ width: `${progressPercent}%` }} />
                    </div>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <a
                    href={featuredMaterial.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#075640] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#064a37]"
                  >
                    <BookOpen size={15} /> Buka Modul <ArrowRight size={14} />
                  </a>
                  <span className="rounded-lg bg-white/80 px-3 py-2.5 text-xs text-[#5d6676]">
                    {featuredGroup.length} materi dalam mata pelajaran
                  </span>
                </div>
              </div>
              <div className="px-4 pb-2 sm:px-5">
                <div className="flex items-center justify-between gap-3 py-4">
                  <h3 className="text-sm font-bold text-[#273347]">Daftar Modul &amp; Jobsheet Terkini</h3>
                  <span className="text-[10px] text-[#7b8190]">{featuredGroup.length} modul</span>
                </div>
                {featuredGroup.map((material, index) => renderMaterialRow(material, index))}
              </div>
            </section>

            <aside className="space-y-4">
              <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#273347]">
                    <BookOpen size={16} className="text-[#08745a]" /> Pratinjau Modul Terpilih
                  </h2>
                  <span className="rounded-full bg-[#fff0e5] px-2 py-1 text-[10px] font-bold text-[#a75a1c]">
                    {featuredMaterial.subjectCode || "MODUL"}
                  </span>
                </div>
                <div className="mt-4 flex min-h-32 items-center justify-center rounded-xl bg-gradient-to-br from-[#dceee7] via-[#dce1f6] to-[#b4d7ca] p-4">
                  {(() => {
                    const PreviewIcon = mediaIcon(featuredMaterial.fileType);
                    return <PreviewIcon size={42} className="text-[#147158]" />;
                  })()}
                </div>
                <p className="mt-3 text-[10px] font-bold uppercase tracking-wide text-[#08745a]">
                  {featuredMaterial.fileType} · {featuredMaterial.durationMinutes
                    ? `${featuredMaterial.durationMinutes} menit`
                    : "Materi pembelajaran"}
                </p>
                <h3 className="mt-1 font-bold text-[#293344]">{featuredMaterial.title}</h3>
                <p className="mt-2 text-xs leading-5 text-[#6e7785]">{featuredMaterial.description}</p>
                <div className="mt-4 flex flex-col gap-2">
                  <a
                    href={featuredMaterial.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#075640] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#064a37]"
                  >
                    <ArrowDownToLine size={14} /> Buka / Unduh Materi
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      updateProgress(featuredMaterial.id, {
                        bookmarked: !featuredMaterial.bookmarked,
                      })
                    }
                    disabled={updatingId === featuredMaterial.id}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#e3e5ed] px-3 py-2.5 text-xs font-semibold text-[#394257] hover:bg-[#f7f8fc] disabled:opacity-60"
                  >
                    <Bookmark size={14} />
                    {featuredMaterial.bookmarked ? "Hapus dari Tersimpan" : "Simpan Materi"}
                  </button>
                </div>
              </section>
              <section className="rounded-2xl border border-[#e8e9f0] bg-white p-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#273347]">
                  <Star size={15} className="text-[#d59b27]" /> Detail Pembelajaran
                </h2>
                <ul className="mt-3 space-y-2 text-xs text-[#606b79]">
                  <li className="flex justify-between gap-3"><span>Pengajar</span><span className="text-right font-medium">{featuredMaterial.teacher}</span></li>
                  <li className="flex justify-between gap-3"><span>Jenis media</span><span className="font-medium">{featuredMaterial.fileType}</span></li>
                  <li className="flex justify-between gap-3"><span>Diterbitkan</span><span className="font-medium">{shortDate(featuredMaterial.createdAt)}</span></li>
                  <li className="flex justify-between gap-3"><span>Status belajar</span><span className="font-medium text-[#08745a]">{featuredMaterial.progress}</span></li>
                </ul>
              </section>
            </aside>
          </div>

          {otherGroups.length ? (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#273347]">Mata Pelajaran Lainnya</h2>
                <span className="text-xs text-[#7b8190]">{filteredMaterials.length} materi ditampilkan</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {otherGroups.map((group) => {
                  const material = group[0];
                  if (!material) return null;
                  const done = group.filter((item) => item.progress === "Selesai").length;
                  const Icon = mediaIcon(material.fileType);
                  return (
                    <article key={material.subjectCode || material.subject} className="rounded-xl border border-[#e8e9f0] bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="rounded-full bg-[#edf0ff] px-2 py-1 text-[10px] font-bold text-[#4c598b]">
                            {material.subjectCode || material.category}
                          </span>
                          <h3 className="mt-2 font-bold text-[#273347]">{material.subject}</h3>
                        </div>
                        <span className="rounded-lg bg-[#eef8f3] p-2 text-[#08745a]"><Icon size={17} /></span>
                      </div>
                      <p className="mt-1 text-xs text-[#71798a]">{material.teacher} · {group.length} materi</p>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e8e9f4]">
                        <div
                          className="h-full bg-[#07805e]"
                          style={{ width: `${group.length ? Math.round((done / group.length) * 100) : 0}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] text-[#7b8190]">{done}/{group.length} selesai</p>
                      <p className="mt-3 line-clamp-2 min-h-9 text-xs text-[#596273]">{material.title}</p>
                      <a
                        href={material.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#f2f4fb] px-3 py-2 text-xs font-semibold text-[#36405c] hover:bg-[#e8ebf7]"
                      >
                        Buka Modul <ArrowRight size={13} />
                      </a>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <section className="rounded-2xl border border-dashed border-[#d9dce6] bg-white px-5 py-12 text-center">
          <GraduationCap className="mx-auto text-[#8b91a2]" size={32} />
          <h2 className="mt-3 font-semibold text-[#343b4f]">Materi belum tersedia</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#747c8c]">
            Materi aktif untuk kelasmu akan muncul di halaman ini setelah guru mengunggahnya.
          </p>
        </section>
      )}

      <footer className="flex items-center justify-between gap-4 rounded-xl bg-[#064b3c] p-4 text-white">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9be9c3]">
            <GraduationCap size={15} /> CitraLearn · {data.student}
          </p>
          <p className="mt-1 text-xs text-white/75">Terus belajar, berkarya, dan raih prestasi terbaikmu.</p>
        </div>
        <p className="hidden text-xs text-white/70 sm:block">{data.academicYear}</p>
      </footer>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <article className="rounded-xl border border-[#e8e9f0] bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#73798a]">{label}</p>
          <p className="mt-1 text-2xl font-bold text-[#222b3c]">{value}</p>
        </div>
        <span className={`rounded-lg p-2 ${color}`}>{icon}</span>
      </div>
      <p className="mt-2 text-[10px] text-[#808697]">{detail}</p>
    </article>
  );
}

function CategoryButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-semibold transition-colors ${
        active
          ? "bg-[#075640] text-white"
          : "bg-[#f0f1fb] text-[#4b5068] hover:bg-[#e7e9f7]"
      }`}
    >
      {children}
    </button>
  );
}
