"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  Award,
  BookOpenCheck,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { StudentNavigation } from "@/components/siswa/student-navigation";
import {
  calculateWeightedGrade,
  gradeComponentWeights,
  gradeComponents,
  type GradeComponent,
} from "@/lib/grade-calculations";

type TranscriptGrade = {
  id: string;
  title: string;
  type: string;
  component: GradeComponent;
  score: number;
  feedback: string;
  semester: 1 | 2;
  assessedAt: string;
};

type TranscriptSubject = {
  id: string;
  name: string;
  code: string;
  minimumPassingScore: number;
  grades: TranscriptGrade[];
};

type Period = "all" | "1" | "2";

export type StudentTranscriptData = {
  student: string;
  classroom: string;
  academicYear: string;
  initialPeriod: Period;
  totalStudents: number;
  ranks: Record<Period, { rank: number | null; total: number }>;
  subjects: TranscriptSubject[];
  generatedAt: string;
};

function downloadTranscriptCsv(subjects: {
  name: string;
  code: string;
  minimumPassingScore: number;
  grades: TranscriptGrade[];
  average: number | null;
}[], period: Period, academicYear: string) {
  const rows = [
    ["Mata Pelajaran", "Kode", "Komponen", "Nilai", "Rata-rata", "KKM", "Tahun Ajaran"],
    ...subjects.flatMap((subject) => [
      ...gradeComponents.flatMap((component) => {
        const values = subject.grades.filter((grade) => grade.component === component);
        return values.map((grade) => [
          subject.name,
          subject.code,
          component,
          grade.score,
          subject.average === null ? "" : subject.average.toFixed(2),
          subject.minimumPassingScore,
          academicYear,
        ]);
      }),
    ]),
  ];
  const csv = rows
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blobUrl = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = `transkrip-${period === "all" ? "semua-semester" : `semester-${period}`}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

export function StudentTranscript({ data }: { data: StudentTranscriptData }) {
  const [period, setPeriod] = useState<Period>(data.initialPeriod);
  const report = useMemo(() => {
    const subjects = data.subjects.map((subject) => {
      const grades = subject.grades
        .filter((grade) => period === "all" || grade.semester === Number(period))
        .sort((a, b) => b.assessedAt.localeCompare(a.assessedAt));
      const componentAverages = new Map<GradeComponent, { average: number; count: number }>();
      for (const component of gradeComponents) {
        const values = grades.filter((grade) => grade.component === component);
        if (values.length) {
          componentAverages.set(component, {
            average: values.reduce((sum, grade) => sum + grade.score, 0) / values.length,
            count: values.length,
          });
        }
      }
      const average = calculateWeightedGrade(
        grades.map((grade) => ({ component: grade.component, score: grade.score })),
      );
      return { ...subject, grades, componentAverages, average };
    });
    const scoredSubjects = subjects.filter((subject) => subject.average !== null);
    const average = scoredSubjects.length
      ? scoredSubjects.reduce((sum, subject) => sum + (subject.average ?? 0), 0) / scoredSubjects.length
      : null;
    const passed = scoredSubjects.filter(
      (subject) => (subject.average ?? 0) >= subject.minimumPassingScore,
    ).length;
    const assessmentCount = subjects.reduce((sum, subject) => sum + subject.grades.length, 0);
    return {
      subjects,
      average,
      passed,
      scoredCount: scoredSubjects.length,
      assessmentCount,
      mastery: scoredSubjects.length ? Math.round((passed / scoredSubjects.length) * 100) : null,
    };
  }, [data.subjects, period]);
  const rank = data.ranks[period];
  const generatedLabel = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(data.generatedAt));

  return (
    <main className="min-h-screen bg-[#f5f8f6] text-[#21332c] print:bg-white">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        <aside className="sticky top-0 hidden h-screen w-[245px] shrink-0 flex-col border-r border-[#e1ebe5] bg-white lg:flex print:hidden">
          <div className="border-b border-[#eaf0ec] px-5 py-6">
            <p className="text-xl font-black text-[#075640]">SMK Citra Negara</p>
            <p className="mt-1 text-xs text-[#728078]">Portal Siswa</p>
          </div>
          <div className="flex-1 px-3 py-5"><StudentNavigation /></div>
          <div className="border-t border-[#eaf0ec] p-4 text-xs text-[#728078]">Transkrip akademik siswa</div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="bg-gradient-to-r from-[#064b3a] to-[#087451] px-5 py-7 text-white sm:px-8 print:bg-white print:text-[#21332c]">
            <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-white/75 print:text-[#728078]">Laporan akademik siswa</p>
                <h1 className="mt-1 text-2xl font-black sm:text-3xl">Transkrip Nilai</h1>
                <p className="mt-2 text-sm text-white/80 print:text-[#728078]">{data.student} · {data.classroom} · {data.academicYear}</p>
              </div>
              <div className="hidden items-center gap-2 rounded-full border border-white/25 px-3 py-2 text-xs font-semibold sm:flex print:hidden">
                <ShieldCheck size={16} /> Data dari database sekolah
              </div>
            </div>
          </header>
          <div className="border-b border-[#e1ebe5] bg-white px-3 py-2 lg:hidden print:hidden">
            <StudentNavigation mobile />
          </div>

          <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-8 sm:py-8">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
              <label className="max-w-xs text-xs font-semibold text-[#64736b]">
                Periode nilai
                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value as Period)}
                  className="mt-2 h-11 w-full rounded-xl border border-[#dbe6df] bg-white px-3 text-sm text-[#21332c]"
                >
                  <option value="all">Semua semester</option>
                  <option value="1">Semester Ganjil</option>
                  <option value="2">Semester Genap</option>
                </select>
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadTranscriptCsv(report.subjects, period, data.academicYear)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#bfd9ca] bg-white px-4 py-2.5 text-sm font-semibold text-[#075640] hover:bg-[#eff7f2]"
                >
                  <ArrowDownToLine size={16} /> Unduh CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#075640] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#064b3a]"
                >
                  <Printer size={16} /> Cetak / PDF
                </button>
              </div>
            </div>

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <article className="rounded-2xl border border-[#e1ebe5] bg-white p-5">
                <div className="flex items-center justify-between text-[#687870]"><span className="text-sm">Rata-rata rapor</span><ChartNoAxesColumnIncreasing size={19} /></div>
                <p className="mt-4 text-3xl font-black text-[#075640]">{report.average === null ? "--" : report.average.toFixed(2)}</p>
                <p className="mt-1 text-xs text-[#829087]">Berdasarkan komponen nilai tercatat</p>
              </article>
              <article className="rounded-2xl border border-[#e1ebe5] bg-white p-5">
                <div className="flex items-center justify-between text-[#687870]"><span className="text-sm">Peringkat kelas</span><Award size={19} /></div>
                <p className="mt-4 text-3xl font-black text-[#075640]">{rank.rank ? `${rank.rank} / ${rank.total}` : "--"}</p>
                <p className="mt-1 text-xs text-[#829087]">Dihitung dari siswa yang memiliki nilai</p>
              </article>
              <article className="rounded-2xl border border-[#e1ebe5] bg-white p-5">
                <div className="flex items-center justify-between text-[#687870]"><span className="text-sm">Capaian KKM</span><CircleCheck size={19} /></div>
                <p className="mt-4 text-3xl font-black text-[#075640]">{report.mastery === null ? "--" : `${report.mastery}%`}</p>
                <p className="mt-1 text-xs text-[#829087]">{report.passed} dari {report.scoredCount} mata pelajaran mencapai KKM</p>
              </article>
              <article className="rounded-2xl border border-[#e1ebe5] bg-white p-5">
                <div className="flex items-center justify-between text-[#687870]"><span className="text-sm">Asesmen tercatat</span><BookOpenCheck size={19} /></div>
                <p className="mt-4 text-3xl font-black text-[#075640]">{report.assessmentCount}</p>
                <p className="mt-1 text-xs text-[#829087]">Nilai yang masuk pada periode dipilih</p>
              </article>
            </section>

            <section className="mt-6 overflow-hidden rounded-2xl border border-[#e1ebe5] bg-white">
              <div className="flex flex-col gap-2 border-b border-[#edf2ee] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-bold">Rekap per mata pelajaran</h2>
                  <p className="mt-1 text-xs text-[#829087]">Rata-rata komponen dinormalisasi berdasarkan komponen yang memiliki nilai.</p>
                </div>
                <div className="text-xs text-[#728078]">Diperbarui {generatedLabel}</div>
              </div>
              {!report.subjects.length ? (
                <p className="px-5 py-12 text-center text-sm text-[#728078]">Belum ada mata pelajaran yang terdaftar untuk kelas ini.</p>
              ) : (
                <div className="divide-y divide-[#edf2ee]">
                  {report.subjects.map((subject) => {
                    const passed = subject.average !== null && subject.average >= subject.minimumPassingScore;
                    const latestFeedback = subject.grades.find((grade) => grade.feedback)?.feedback;
                    return (
                      <article key={subject.id} className="p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <h3 className="font-bold">{subject.name}</h3>
                            <p className="mt-1 text-xs text-[#829087]">{subject.code || "Mata pelajaran"} · KKM {subject.minimumPassingScore}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${subject.average === null ? "bg-[#f1f3f2] text-[#728078]" : passed ? "bg-[#e5f5e9] text-[#237444]" : "bg-[#fff0df] text-[#9a6018]"}`}>
                              {subject.average === null ? "Belum ada nilai" : passed ? "Mencapai KKM" : "Perlu penguatan"}
                            </span>
                            <strong className="min-w-14 text-right text-xl text-[#075640]">{subject.average === null ? "--" : subject.average.toFixed(2)}</strong>
                          </div>
                        </div>
                        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                          {gradeComponents.map((component) => {
                            const componentScore = subject.componentAverages.get(component);
                            return (
                              <div key={component} className="rounded-xl bg-[#f6f9f7] px-3 py-2.5">
                                <p className="text-[11px] text-[#728078]">{component} · {gradeComponentWeights[component]}%</p>
                                <p className="mt-1 text-sm font-bold">{componentScore ? componentScore.average.toFixed(1) : "--"}{componentScore ? <span className="ml-1 text-[10px] font-normal text-[#829087]">({componentScore.count} nilai)</span> : null}</p>
                              </div>
                            );
                          })}
                        </div>
                        {subject.grades.length ? (
                          <details className="mt-4">
                            <summary className="cursor-pointer text-xs font-semibold text-[#075640]">Lihat rincian asesmen ({subject.grades.length})</summary>
                            <div className="mt-3 overflow-x-auto">
                              <table className="w-full min-w-[540px] text-left text-xs">
                                <thead className="text-[#829087]"><tr><th className="py-2 font-medium">Asesmen</th><th className="py-2 font-medium">Komponen</th><th className="py-2 font-medium">Tanggal</th><th className="py-2 text-right font-medium">Nilai</th></tr></thead>
                                <tbody className="divide-y divide-[#edf2ee]">
                                  {subject.grades.map((grade) => (
                                    <tr key={grade.id}>
                                      <td className="py-2.5 pr-3">{grade.title}{grade.feedback ? <p className="mt-1 text-[#728078]">Catatan guru: {grade.feedback}</p> : null}</td>
                                      <td className="py-2.5 pr-3">{grade.component}</td>
                                      <td className="py-2.5 pr-3">{formatDate(grade.assessedAt)}</td>
                                      <td className="py-2.5 text-right font-bold">{grade.score}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </details>
                        ) : null}
                        {latestFeedback ? <p className="mt-3 text-xs text-[#687870]">Catatan terbaru guru: {latestFeedback}</p> : null}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <p className="mt-5 text-center text-xs text-[#829087]">
              Rapor ini merangkum nilai yang tersimpan di sistem sekolah. Untuk pengesahan resmi, hubungi wali kelas atau bagian kurikulum.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
