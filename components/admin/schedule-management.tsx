"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock3, Pencil, Plus, Search, Trash2, X } from "lucide-react";

interface ScheduleItem {
  id: string;
  weekday: string;
  startTime: string;
  endTime: string;
  classroomId: string;
  subjectId: string;
  teacherId: string;
  classroom: string;
  subject: string;
  teacher: string;
}

interface ScheduleOptions {
  weekdays: string[];
  classrooms: { id: string; name: string; academicYear: string }[];
  subjects: { id: string; name: string }[];
  teachers: { id: string; name: string }[];
}

interface ScheduleForm {
  weekday: string;
  startTime: string;
  endTime: string;
  classroom: string;
  subject: string;
  teacher: string;
}

const emptyForm: ScheduleForm = {
  weekday: "",
  startTime: "",
  endTime: "",
  classroom: "",
  subject: "",
  teacher: "",
};

export function ScheduleManagement() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [options, setOptions] = useState<ScheduleOptions>({
    weekdays: [],
    classrooms: [],
    subjects: [],
    teachers: [],
  });
  const [search, setSearch] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const loadSchedules = useCallback(async () => {
    const response = await fetch("/api/Admin/jadwal");
    const data = (await response.json()) as {
      schedules?: ScheduleItem[];
      options?: ScheduleOptions;
      message?: string;
    };
    if (!response.ok || !data.schedules || !data.options) {
      throw new Error(data.message ?? "Jadwal gagal dimuat.");
    }
    setSchedules(data.schedules);
    setOptions(data.options);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/Admin/jadwal")
      .then(async (response) => {
        const data = (await response.json()) as {
          schedules?: ScheduleItem[];
          options?: ScheduleOptions;
          message?: string;
        };
        if (!response.ok || !data.schedules || !data.options) {
          throw new Error(data.message ?? "Jadwal gagal dimuat.");
        }
        if (active) {
          setSchedules(data.schedules);
          setOptions(data.options);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Jadwal gagal dimuat.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredSchedules = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return schedules.filter((schedule) =>
      [
        schedule.weekday,
        schedule.startTime,
        schedule.endTime,
        schedule.classroom,
        schedule.subject,
        schedule.teacher,
      ].some((value) => value.toLocaleLowerCase("id").includes(query)),
    );
  }, [schedules, search]);

  function openCreateForm() {
    setEditingScheduleId(null);
    setForm({
      ...emptyForm,
      weekday: options.weekdays[0] ?? "",
      classroom: options.classrooms[0]?.id ?? "",
      subject: options.subjects[0]?.id ?? "",
      teacher: options.teachers[0]?.id ?? "",
    });
    setError("");
    setIsFormOpen(true);
  }

  function openEditForm(schedule: ScheduleItem) {
    setEditingScheduleId(schedule.id);
    setForm({
      weekday: schedule.weekday,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      classroom: schedule.classroomId,
      subject: schedule.subjectId,
      teacher: schedule.teacherId,
    });
    setError("");
    setIsFormOpen(true);
  }

  async function saveSchedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const response = await fetch(
        editingScheduleId ? `/api/Admin/jadwal/${editingScheduleId}` : "/api/Admin/jadwal",
        {
          method: editingScheduleId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Jadwal gagal disimpan.");
      }

      await loadSchedules();
      setForm(emptyForm);
      setEditingScheduleId(null);
      setIsFormOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jadwal gagal disimpan.");
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteSchedule(schedule: ScheduleItem) {
    if (!window.confirm(`Hapus jadwal ${schedule.subject} untuk ${schedule.classroom}?`)) {
      return;
    }

    setError("");
    try {
      const response = await fetch(`/api/Admin/jadwal/${schedule.id}`, { method: "DELETE" });
      const data = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(data.message ?? "Jadwal gagal dihapus.");
      }
      setSchedules((current) => current.filter((item) => item.id !== schedule.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jadwal gagal dihapus.");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px] 2xl:text-[52px]">
            Jadwal
          </h1>
          <p className="mt-3 text-lg text-[#4d4d4d]">
            Kelola jadwal pembelajaran berdasarkan kelas, mata pelajaran, dan guru.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-2 rounded-xl bg-[#2f8d51] px-5 py-3 font-semibold text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]"
        >
          <Plus size={18} />
          Tambah Jadwal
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
            aria-labelledby="schedule-form-title"
            className="my-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 id="schedule-form-title" className="text-2xl font-bold text-[#1b1b1b]">
                {editingScheduleId ? "Ubah Jadwal" : "Tambah Jadwal"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Tutup formulir"
                className="rounded-lg p-2 text-[#4d4d4d] hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {options.classrooms.length === 0 ||
            options.subjects.length === 0 ||
            options.teachers.length === 0 ? (
              <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                Tambahkan kelas, mata pelajaran, dan akun guru aktif terlebih dahulu sebelum membuat jadwal.
              </p>
            ) : (
              <form onSubmit={saveSchedule} className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Hari
                  <select
                    required
                    value={form.weekday}
                    onChange={(event) => setForm({ ...form, weekday: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  >
                    <option value="">Pilih hari</option>
                    {options.weekdays.map((day) => <option key={day} value={day}>{day}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Kelas
                  <select
                    required
                    value={form.classroom}
                    onChange={(event) => setForm({ ...form, classroom: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  >
                    <option value="">Pilih kelas</option>
                    {options.classrooms.map((classroom) => (
                      <option key={classroom.id} value={classroom.id}>
                        {classroom.name} ({classroom.academicYear})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Mata pelajaran
                  <select
                    required
                    value={form.subject}
                    onChange={(event) => setForm({ ...form, subject: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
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
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  >
                    <option value="">Pilih guru</option>
                    {options.teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Waktu mulai
                  <input
                    required
                    type="time"
                    value={form.startTime}
                    onChange={(event) => setForm({ ...form, startTime: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-[#333]">
                  Waktu selesai
                  <input
                    required
                    type="time"
                    value={form.endTime}
                    onChange={(event) => setForm({ ...form, endTime: event.target.value })}
                    className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3"
                  />
                </label>
                <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="rounded-xl border border-[#d7ddd8] px-4 py-2.5 font-semibold text-[#333]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl bg-[#2f8d51] px-5 py-2.5 font-semibold text-white disabled:opacity-60"
                  >
                    {isSaving ? "Menyimpan..." : editingScheduleId ? "Simpan Perubahan" : "Simpan Jadwal"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : null}

      <section className="mt-8 rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full max-w-[420px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari hari, kelas, mata pelajaran, atau guru"
              className="h-12 w-full rounded-full border border-[#d7ddd8] bg-[#f0f4f1] pl-11 pr-4 text-sm text-[#222] placeholder:text-[#6a6a6a] focus:outline-none"
            />
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-3 text-sm font-medium text-[#2a2a2a]">
            <CalendarDays size={18} />
            Semua Tahun Ajaran
          </div>
        </div>

        <div className="mt-6 overflow-x-auto rounded-[18px] border border-[#d7ddd8]">
          <table className="min-w-[760px] w-full text-left">
            <thead className="bg-[#f2f4f2] text-xs font-semibold uppercase tracking-[0.12em] text-[#5a5a5a]">
              <tr>
                <th className="px-4 py-3">Hari</th>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3">Mata Pelajaran</th>
                <th className="px-4 py-3">Guru</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-[#6a6a6a]">Memuat jadwal...</td></tr>
              ) : filteredSchedules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#6a6a6a]">
                    {schedules.length === 0 ? "Belum ada jadwal. Tambahkan jadwal pertama." : "Jadwal tidak ditemukan."}
                  </td>
                </tr>
              ) : (
                filteredSchedules.map((schedule) => (
                  <tr key={schedule.id} className="border-t border-[#e5e7e6] bg-white">
                    <td className="px-4 py-4 font-medium text-[#1b1b1b]">{schedule.weekday}</td>
                    <td className="px-4 py-4 text-[#4d4d4d]">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={15} />
                        {schedule.startTime} - {schedule.endTime}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-[#edf5ef] px-2.5 py-1 text-sm font-semibold text-[#2d8a4f]">
                        {schedule.classroom}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-[#4d4d4d]">{schedule.subject}</td>
                    <td className="px-4 py-4 text-[#4d4d4d]">{schedule.teacher}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(schedule)}
                          aria-label={`Ubah jadwal ${schedule.subject}`}
                          className="rounded-lg border border-[#d7ddd8] p-2 text-[#2f8d51] hover:bg-[#f0f4f1]"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteSchedule(schedule)}
                          aria-label={`Hapus jadwal ${schedule.subject}`}
                          className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
