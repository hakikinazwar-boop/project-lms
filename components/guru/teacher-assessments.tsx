"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import type { OnlineAssessmentType } from "@/models";

type Assignment = {
  classroomId: string;
  classroom: string;
  subjectId: string;
  subject: string;
};

type Assessment = {
  id: string;
  title: string;
  type: OnlineAssessmentType;
  classroom: string;
  subject: string;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  questionCount: number;
  essayQuestions: { id: string; prompt: string; points: number }[];
  results: {
    id: string;
    attemptNumber: number;
    student: string;
    status: string;
    score: number | null;
    submittedAt: string | null;
    answers: {
      questionId: string;
      textAnswer: string;
      pointsAwarded: number | null;
      feedback: string;
    }[];
  }[];
};

type QuestionDraft = {
  type: "Pilihan Ganda" | "Esai";
  prompt: string;
  options: string[];
  correctOption: number;
  points: number;
};

function localDateTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function newQuestion(): QuestionDraft {
  return {
    type: "Pilihan Ganda",
    prompt: "",
    options: ["", "", "", ""],
    correctOption: 0,
    points: 1,
  };
}

export function TeacherAssessments({
  teacher,
  assignments,
  assessments,
}: {
  teacher: string;
  assignments: Assignment[];
  assessments: Assessment[];
}) {
  const router = useRouter();
  const [questions, setQuestions] = useState<QuestionDraft[]>([newQuestion()]);
  const [notice, setNotice] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [gradingAttemptId, setGradingAttemptId] = useState("");

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((current) =>
      current.map((question, itemIndex) =>
        itemIndex === index ? { ...question, ...patch } : question,
      ),
    );
  }

  async function createAssessment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setIsSaving(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const assignment = assignments.find(
      (item) => `${item.classroomId}:${item.subjectId}` === formData.get("assignment"),
    );
    if (!assignment) {
      setNotice("Pilih kelas dan mata pelajaran yang Anda ampu.");
      setIsSaving(false);
      return;
    }

    try {
      const response = await fetch("/api/Guru/asesmen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.get("title"),
          description: formData.get("description"),
          type: formData.get("type"),
          classroom: assignment.classroomId,
          subject: assignment.subjectId,
          opensAt: new Date(String(formData.get("opensAt"))).toISOString(),
          closesAt: new Date(String(formData.get("closesAt"))).toISOString(),
          durationMinutes: Number(formData.get("durationMinutes")),
          questions: questions.map((question) =>
            question.type === "Esai"
              ? { type: question.type, prompt: question.prompt, points: question.points }
              : question,
          ),
        }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setNotice(result.message ?? "Kuis atau ujian gagal disimpan.");
        return;
      }
      form.reset();
      setQuestions([newQuestion()]);
      setNotice(result.message ?? "Kuis atau ujian berhasil dibuat.");
      router.refresh();
    } catch (error) {
      console.error("Gagal menghubungi server untuk membuat asesmen:", error);
      setNotice("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  async function saveEssayGrades(
    event: React.FormEvent<HTMLFormElement>,
    assessment: Assessment,
    result: Assessment["results"][number],
  ) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setNotice("");
    setGradingAttemptId(result.id);
    try {
      const response = await fetch(`/api/Guru/asesmen/${assessment.id}/nilai`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: result.id,
          essayAnswers: assessment.essayQuestions.map((question) => ({
            questionId: question.id,
            pointsAwarded: Number(formData.get(`points-${question.id}`)),
            feedback: String(formData.get(`feedback-${question.id}`) ?? ""),
          })),
        }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setNotice(body.message ?? "Penilaian esai gagal disimpan.");
        return;
      }
      setNotice(body.message ?? "Penilaian esai berhasil disimpan.");
      router.refresh();
    } catch (error) {
      console.error("Gagal menyimpan nilai esai:", error);
      setNotice("Tidak dapat menghubungi server untuk menyimpan nilai esai.");
    } finally {
      setGradingAttemptId("");
    }
  }

  const now = new Date();
  const closingTime = new Date(now.getTime() + 60 * 60_000);

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="text-sm font-medium text-emerald-700">Ruang Guru · {teacher}</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Kuis & Ujian Online</h1>
        <p className="mt-2 text-sm text-slate-600">
          Buat soal pilihan ganda dan esai untuk kelas yang Anda ampu. Esai dinilai manual oleh Guru.
        </p>
        <nav aria-label="Navigasi guru" className="mt-4 flex flex-wrap gap-2">
          {[
            ["Dashboard", "/guru"],
            ["Kelas", "/guru/kelolakelas"],
            ["Materi & Tugas", "/guru/materitugas"],
            ["Kuis & Ujian", "/guru/asesmen"],
            ["Penilaian", "/guru/penilaian"],
            ["Rekap Nilai", "/guru/rekap-nilai"],
            ["Jadwal", "/guru/jadwal"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={href === "/guru/asesmen" ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                href === "/guru/asesmen"
                  ? "bg-emerald-800 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Buat asesmen</h2>
        <form className="mt-4 space-y-5" onSubmit={createAssessment}>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Judul
              <input name="title" required minLength={3} maxLength={150} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Jenis asesmen
              <select name="type" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option value="Kuis">Kuis</option>
                <option value="Ujian">Ujian online</option>
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
              Kelas dan mata pelajaran
              <select name="assignment" required defaultValue="" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option value="" disabled>Pilih kelas dan mata pelajaran</option>
                {assignments.map((item) => (
                  <option key={`${item.classroomId}:${item.subjectId}`} value={`${item.classroomId}:${item.subjectId}`}>
                    {item.classroom} · {item.subject}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700 md:col-span-2">
              Keterangan (opsional)
              <textarea name="description" rows={2} maxLength={2000} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Mulai
              <input name="opensAt" type="datetime-local" required defaultValue={localDateTime(now)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Tutup
              <input name="closesAt" type="datetime-local" required defaultValue={localDateTime(closingTime)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="space-y-1 text-sm font-medium text-slate-700">
              Durasi (menit)
              <input name="durationMinutes" type="number" min={1} max={180} required defaultValue={30} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-slate-900">Pertanyaan</h3>
              <button
                type="button"
                disabled={questions.length >= 50}
                onClick={() => setQuestions((current) => [...current, newQuestion()])}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50"
              >
                <Plus size={16} /> Tambah
              </button>
            </div>
            {questions.map((question, index) => (
              <fieldset key={index} className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <legend className="font-medium text-slate-800">Pertanyaan {index + 1}</legend>
                  {questions.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Hapus pertanyaan ${index + 1}`}
                      onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      className="text-rose-700 hover:text-rose-900"
                    >
                      <Trash2 size={17} />
                    </button>
                  ) : null}
                </div>
                <label className="block text-sm font-medium text-slate-700">
                  Bentuk soal
                  <select
                    value={question.type}
                    onChange={(event) =>
                      updateQuestion(index, {
                        type: event.target.value as QuestionDraft["type"],
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="Pilihan Ganda">Pilihan ganda</option>
                    <option value="Esai">Esai</option>
                  </select>
                </label>
                <textarea
                  required
                  minLength={5}
                  maxLength={1000}
                  value={question.prompt}
                  onChange={(event) => updateQuestion(index, { prompt: event.target.value })}
                  placeholder="Tulis pertanyaan"
                  rows={2}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                {question.type === "Pilihan Ganda" ? (
                  <>
                    <div className="grid gap-2 md:grid-cols-2">
                      {question.options.map((option, optionIndex) => (
                        <label key={optionIndex} className="flex items-center gap-2 text-sm">
                          <input
                            type="radio"
                            name={`correct-${index}`}
                            checked={question.correctOption === optionIndex}
                            onChange={() => updateQuestion(index, { correctOption: optionIndex })}
                            aria-label={`Tandai pilihan ${optionIndex + 1} sebagai jawaban benar`}
                          />
                          <input
                            required
                            value={option}
                            onChange={(event) => {
                              const options = [...question.options];
                              options[optionIndex] = event.target.value;
                              updateQuestion(index, { options });
                            }}
                            placeholder={`Pilihan ${optionIndex + 1}`}
                            maxLength={200}
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2"
                          />
                        </label>
                      ))}
                    </div>
                    <p className="text-xs text-slate-500">Pilih radio di samping opsi yang merupakan jawaban benar.</p>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">Jawaban siswa akan dinilai oleh Guru setelah dikumpulkan.</p>
                )}
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  Bobot poin
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={question.points}
                    onChange={(event) => updateQuestion(index, { points: Number(event.target.value) })}
                    className="w-24 rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>
              </fieldset>
            ))}
          </div>
          {notice ? <p role="status" className="text-sm text-emerald-800">{notice}</p> : null}
          <button
            type="submit"
            disabled={isSaving || assignments.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            <Save size={16} /> {isSaving ? "Menyimpan..." : "Simpan asesmen"}
          </button>
          {assignments.length === 0 ? (
            <p className="text-sm text-amber-800">Anda belum memiliki penugasan kelas dan mata pelajaran aktif.</p>
          ) : null}
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Asesmen yang dibuat</h2>
        {assessments.length ? (
          <div className="mt-4 divide-y divide-slate-100">
            {assessments.map((assessment) => (
              <article key={assessment.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold text-slate-900">{assessment.title}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {assessment.type} · {assessment.classroom} · {assessment.subject}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {assessment.questionCount} pertanyaan · {assessment.durationMinutes} menit ·{" "}
                    {assessment.results.length} percobaan
                  </p>
                </div>
                <p className="text-xs text-slate-600">
                  {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(assessment.opensAt))}
                  {" – "}
                  {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(assessment.closesAt))}
                </p>
                {assessment.results.length ? (
                  <details className="w-full rounded-lg bg-slate-50 p-3">
                    <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                      Lihat hasil siswa ({assessment.results.length})
                    </summary>
                    <div className="mt-3 divide-y divide-slate-200">
                      {assessment.results.map((result) => (
                        <article key={result.id} className="py-3">
                          <div className="flex flex-wrap justify-between gap-2 text-sm">
                            <span className="text-slate-700">
                              {result.student} · Percobaan {result.attemptNumber}
                            </span>
                            <span className="font-medium text-slate-800">
                              {result.status === "Selesai"
                                ? `Nilai ${result.score?.toFixed(2) ?? "—"}`
                                : result.status === "Menunggu Penilaian"
                                  ? "Menunggu penilaian esai"
                                  : result.status === "Mengumpulkan"
                                    ? "Jawaban sedang diproses"
                                    : "Sedang mengerjakan"}
                            </span>
                          </div>
                          {assessment.essayQuestions.length > 0 &&
                          ["Menunggu Penilaian", "Selesai"].includes(result.status) ? (
                            <form
                              className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-white p-3"
                              onSubmit={(event) => void saveEssayGrades(event, assessment, result)}
                            >
                              {assessment.essayQuestions.map((question) => {
                                const answer = result.answers.find(
                                  (item) => item.questionId === question.id,
                                );
                                return (
                                  <fieldset key={question.id} className="space-y-2">
                                    <legend className="text-sm font-semibold text-slate-800">
                                      {question.prompt} ({question.points} poin)
                                    </legend>
                                    <p className="whitespace-pre-wrap rounded bg-slate-50 p-2 text-sm text-slate-700">
                                      {answer?.textAnswer || "Tidak ada jawaban."}
                                    </p>
                                    <label className="block text-xs font-medium text-slate-600">
                                      Poin diberikan
                                      <input
                                        name={`points-${question.id}`}
                                        type="number"
                                        min={0}
                                        max={question.points}
                                        step="any"
                                        required
                                        defaultValue={answer?.pointsAwarded ?? ""}
                                        className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
                                      />
                                    </label>
                                    <label className="block text-xs font-medium text-slate-600">
                                      Umpan balik (opsional)
                                      <textarea
                                        name={`feedback-${question.id}`}
                                        maxLength={1000}
                                        defaultValue={answer?.feedback ?? ""}
                                        rows={2}
                                        className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
                                      />
                                    </label>
                                  </fieldset>
                                );
                              })}
                              <button
                                type="submit"
                                disabled={gradingAttemptId === result.id}
                                className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                              >
                                {gradingAttemptId === result.id ? "Menyimpan..." : "Simpan nilai esai"}
                              </button>
                            </form>
                          ) : null}
                        </article>
                      ))}
                    </div>
                  </details>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">Belum ada kuis atau ujian yang dibuat.</p>
        )}
      </section>
    </main>
  );
}
