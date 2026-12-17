"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Play } from "lucide-react";
import type { OnlineAssessmentType } from "@/models";

type AssessmentSummary = {
  id: string;
  title: string;
  description: string;
  type: OnlineAssessmentType;
  subject: string;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  questionCount: number;
  attemptCount: number;
  averageScore: number | null;
  attempt: {
    attemptNumber: number;
    status: string;
    score: number | null;
    startedAt: string;
    submittedAt: string | null;
  } | null;
};

type Question = {
  id: string;
  prompt: string;
  type: "Pilihan Ganda" | "Esai";
  options?: string[];
  points: number;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function StudentAssessments({
  assessments,
  emptyMessage = "Belum ada kuis atau ujian untuk kelasmu.",
}: {
  assessments: AssessmentSummary[];
  emptyMessage?: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<AssessmentSummary | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [startedAt, setStartedAt] = useState("");
  const [answers, setAnswers] = useState<Record<string, number | string | null>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [isLoading, setIsLoading] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [awaitingGrade, setAwaitingGrade] = useState(false);
  const [notice, setNotice] = useState("");
  const autoSubmitStarted = useRef(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    const initialUpdate = window.setTimeout(updateTime, 0);
    const interval = window.setInterval(updateTime, 30_000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(interval);
    };
  }, []);

  const submitAnswers = useCallback(async () => {
    if (!selected || isSubmitting) return;
    setIsSubmitting(true);
    setNotice("");
    try {
      const response = await fetch(`/api/Siswa/asesmen/${selected.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          answers: questions.map((question) =>
            question.type === "Pilihan Ganda"
              ? {
                  questionId: question.id,
                  selectedOption:
                    typeof answers[question.id] === "number" ? answers[question.id] : null,
                }
              : {
                  questionId: question.id,
                  textAnswer:
                    typeof answers[question.id] === "string" ? answers[question.id] : "",
                },
          ),
        }),
      });
      const body = (await response.json()) as {
        message?: string;
        score?: number | null;
        status?: string;
      };
      if (!response.ok) {
        setNotice(body.message ?? "Jawaban gagal dikumpulkan.");
        return;
      }
      setAwaitingGrade(body.status === "Menunggu Penilaian");
      setResult(typeof body.score === "number" ? body.score : null);
      setQuestions([]);
      router.refresh();
    } catch (error) {
      console.error("Gagal menghubungi server untuk mengumpulkan asesmen:", error);
      setNotice("Tidak dapat menghubungi server. Coba kumpulkan jawaban kembali.");
    } finally {
      setIsSubmitting(false);
    }
  }, [answers, isSubmitting, questions, router, selected]);

  useEffect(() => {
    if (!startedAt || !selected || result !== null) return;
    const updateTime = () => {
      const end = Math.min(
        new Date(startedAt).getTime() + selected.durationMinutes * 60_000,
        new Date(selected.closesAt).getTime(),
      );
      setRemainingSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    };
    updateTime();
    const timer = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(timer);
  }, [result, selected, startedAt]);

  useEffect(() => {
    if (!startedAt || !selected || !questions.length || result !== null || isSubmitting) return;
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/Siswa/asesmen/${selected.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save",
            answers: questions.map((question) =>
              question.type === "Pilihan Ganda"
                ? {
                    questionId: question.id,
                    selectedOption:
                      typeof answers[question.id] === "number" ? answers[question.id] : null,
                  }
                : {
                    questionId: question.id,
                    textAnswer:
                      typeof answers[question.id] === "string" ? answers[question.id] : "",
                  },
            ),
          }),
        });
        if (!response.ok) {
          const body = (await response.json()) as { message?: string };
          setNotice(body.message ?? "Jawaban belum tersimpan.");
        }
      } catch (error) {
        console.error("Gagal menyimpan progres asesmen:", error);
        setNotice("Koneksi terputus; perubahan terakhir mungkin belum tersimpan.");
      }
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [answers, isSubmitting, questions, result, selected, startedAt]);

  useEffect(() => {
    if (
      startedAt &&
      remainingSeconds === 0 &&
      result === null &&
      !isSubmitting &&
      questions.length &&
      !autoSubmitStarted.current
    ) {
      autoSubmitStarted.current = true;
      void submitAnswers();
    }
  }, [isSubmitting, questions.length, remainingSeconds, result, startedAt, submitAnswers]);

  async function begin(assessment: AssessmentSummary) {
    setIsLoading(assessment.id);
    setNotice("");
    try {
      const response = await fetch(`/api/Siswa/asesmen/${assessment.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start" }),
      });
      const body = (await response.json()) as {
        message?: string;
        attempt?: {
          attemptNumber: number;
          startedAt: string;
          answers?: {
            questionId: string;
            selectedOption: number | null;
            textAnswer: string;
          }[];
        };
        questions?: Question[];
      };
      if (!response.ok || !body.attempt || !body.questions) {
        setNotice(body.message ?? "Asesmen tidak dapat dimulai.");
        return;
      }
      setSelected(assessment);
      setQuestions(body.questions);
      setStartedAt(body.attempt.startedAt);
      const restoredAnswers = new Map(
        (body.attempt.answers ?? []).map((answer) => [
          answer.questionId,
          answer.textAnswer || answer.selectedOption,
        ]),
      );
      setAnswers(
        Object.fromEntries(
          body.questions.map((question) => [question.id, restoredAnswers.get(question.id) ?? null]),
        ),
      );
      setResult(null);
      setAwaitingGrade(false);
      autoSubmitStarted.current = false;
    } catch (error) {
      console.error("Gagal menghubungi server untuk memulai asesmen:", error);
      setNotice("Tidak dapat menghubungi server. Coba lagi.");
    } finally {
      setIsLoading("");
    }
  }

  const activeAttempt = selected && result === null && questions.length > 0;

  return (
    <main className="mx-auto max-w-6xl space-y-5">
      <header>
        <p className="text-sm font-medium text-emerald-700">Portal Akademik Siswa</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Kuis & Ujian Online</h1>
        <p className="mt-2 text-sm text-slate-600">Kerjakan asesmen dari guru dan lihat hasilnya langsung di transkrip.</p>
      </header>

      {notice ? <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{notice}</p> : null}

      {activeAttempt ? (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">{selected.type}</p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">{selected.title}</h2>
            </div>
            <p aria-live="polite" className="inline-flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-900">
              <Clock3 size={17} />
              {Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, "0")}
            </p>
          </div>
          <div className="mt-5 space-y-5">
            {questions.map((question, index) => (
              <fieldset key={question.id} className="rounded-xl border border-slate-200 p-4">
                <legend className="px-1 font-semibold text-slate-900">
                  {index + 1}. {question.prompt} ({question.points} poin)
                </legend>
                {question.type === "Pilihan Ganda" ? (
                  <div className="mt-2 space-y-2">
                    {(question.options ?? []).map((option, optionIndex) => (
                      <label key={optionIndex} className="flex cursor-pointer items-start gap-2 rounded-lg p-2 hover:bg-slate-50">
                        <input
                          type="radio"
                          name={question.id}
                          checked={answers[question.id] === optionIndex}
                          onChange={() => setAnswers((current) => ({ ...current, [question.id]: optionIndex }))}
                          className="mt-1"
                        />
                        <span className="text-sm text-slate-700">{option}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <textarea
                    value={typeof answers[question.id] === "string" ? String(answers[question.id]) : ""}
                    onChange={(event) =>
                      setAnswers((current) => ({ ...current, [question.id]: event.target.value }))
                    }
                    maxLength={5000}
                    rows={5}
                    placeholder="Tulis jawaban esai"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
              </fieldset>
            ))}
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void submitAnswers()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          >
            <CheckCircle2 size={17} /> {isSubmitting ? "Mengumpulkan..." : "Kumpulkan jawaban"}
          </button>
        </section>
      ) : (result !== null || awaitingGrade) && selected ? (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <CheckCircle2 className="text-emerald-700" size={28} />
          <h2 className="mt-2 text-lg font-bold text-emerald-950">
            {awaitingGrade ? "Jawaban terkumpul" : "Asesmen selesai"}
          </h2>
          <p className="mt-1 text-emerald-900">
            {selected.title}
            {result !== null ? ` · Nilai ${result.toFixed(2)}` : ""}
          </p>
          <p className="mt-1 text-sm text-emerald-800">
            {awaitingGrade
              ? "Jawaban esai menunggu penilaian Guru."
              : "Nilai telah disimpan pada transkrip akademik."}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setResult(null);
              setAwaitingGrade(false);
            }}
            className="mt-4 rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-900"
          >
            Kembali ke daftar
          </button>
        </section>
      ) : null}

      {!activeAttempt ? (
        <section className="grid gap-4 md:grid-cols-2">
          {assessments.map((assessment) => {
            const opensAt = new Date(assessment.opensAt).getTime();
            const closesAt = new Date(assessment.closesAt).getTime();
            const isAvailable = now !== null && now >= opensAt && now < closesAt;
            const canResume = assessment.attempt?.status === "Berlangsung";
            return (
              <article key={assessment.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{assessment.type}</span>
                  <span className={`text-xs font-semibold ${canResume ? "text-blue-700" : isAvailable ? "text-emerald-700" : "text-slate-500"}`}>
                    {canResume
                      ? "Sedang dikerjakan"
                      : assessment.attempt?.status === "Menunggu Penilaian"
                        ? "Menunggu penilaian Guru"
                          : assessment.attempt?.status === "Mengumpulkan"
                            ? "Jawaban sedang diproses"
                        : isAvailable
                          ? "Tersedia"
                          : now === null || now < opensAt
                            ? "Belum dibuka"
                            : "Ditutup"}
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-slate-900">{assessment.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{assessment.subject}</p>
                {assessment.description ? <p className="mt-2 text-sm text-slate-600">{assessment.description}</p> : null}
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  {assessment.questionCount} pertanyaan · {assessment.durationMinutes} menit
                  {" · "}{assessment.attemptCount} percobaan
                  <br />Mulai {formatDate(assessment.opensAt)}
                  <br />Tutup {formatDate(assessment.closesAt)}
                </p>
                {assessment.averageScore !== null ? (
                  <p className="mt-3 font-semibold text-emerald-800">
                    Rata-rata percobaan selesai: {assessment.averageScore.toFixed(2)}
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={
                    (!isAvailable && !canResume) ||
                    assessment.attempt?.status === "Mengumpulkan" ||
                    isLoading === assessment.id
                  }
                  onClick={() => void begin(assessment)}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play size={15} />
                  {isLoading === assessment.id
                    ? "Memuat..."
                    : canResume
                      ? "Lanjutkan"
                      : assessment.attemptCount
                        ? "Coba lagi"
                        : "Mulai"}
                </button>
              </article>
            );
          })}
          {assessments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-600 md:col-span-2">
              {emptyMessage}
            </p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
