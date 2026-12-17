import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { syncOnlineAssessmentGrade } from "@/lib/online-assessment-grades";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  OnlineAssessmentAttemptModel,
  OnlineAssessmentModel,
  type OnlineAssessmentAnswer,
  type OnlineAssessmentQuestion,
  UserModel,
} from "@/models";

const answersSchema = z.array(
  z.object({
    questionId: z.string().regex(/^[\da-f]{24}$/i),
    selectedOption: z.number().int().min(0).max(5).nullable().optional(),
    textAnswer: z.string().max(5000).optional(),
  }),
).max(50);

const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.enum(["save", "submit"]), answers: answersSchema }),
]);

type AssessmentQuestionRecord = OnlineAssessmentQuestion & { _id: Types.ObjectId };
type SubmittedAnswer = z.infer<typeof answersSchema>[number];

function getPublicQuestions(questions: AssessmentQuestionRecord[]) {
  return questions.map((question) => ({
    id: question._id.toString(),
    prompt: question.prompt,
    type: question.type,
    ...(question.type === "Pilihan Ganda" ? { options: question.options ?? [] } : {}),
    points: question.points,
  }));
}

function normalizeAnswers(
  questions: AssessmentQuestionRecord[],
  submitted: SubmittedAnswer[],
): OnlineAssessmentAnswer[] | null {
  if (
    submitted.length !== questions.length ||
    new Set(submitted.map((answer) => answer.questionId)).size !== submitted.length
  ) {
    return null;
  }

  const submittedById = new Map(submitted.map((answer) => [answer.questionId, answer]));
  const normalized: OnlineAssessmentAnswer[] = [];
  for (const question of questions) {
    const answer = submittedById.get(question._id.toString());
    if (!answer) return null;
    if (question.type === "Pilihan Ganda") {
      if (
        answer.textAnswer !== undefined ||
        (answer.selectedOption !== null &&
          answer.selectedOption !== undefined &&
          answer.selectedOption >= (question.options?.length ?? 0))
      ) {
        return null;
      }
      normalized.push({
        questionId: question._id,
        selectedOption: answer.selectedOption ?? null,
      });
    } else {
      if (answer.selectedOption !== undefined && answer.selectedOption !== null) {
        return null;
      }
      normalized.push({
        questionId: question._id,
        textAnswer: answer.textAnswer?.trim() ?? "",
      });
    }
  }
  return normalized;
}

function publicAttemptAnswers(answers: OnlineAssessmentAnswer[]) {
  return answers.map((answer) => ({
    questionId: answer.questionId.toString(),
    selectedOption: answer.selectedOption ?? null,
    textAnswer: answer.textAnswer ?? "",
  }));
}

async function getStudentAssessment(studentId: Types.ObjectId, classroomId: Types.ObjectId, id: string) {
  const assessment = await OnlineAssessmentModel.findOne({
    _id: id,
    classroom: classroomId,
    status: "Aktif",
  }).lean();
  if (!assessment) return null;

  const questions: AssessmentQuestionRecord[] = assessment.questions;
  const attempt = await OnlineAssessmentAttemptModel.findOne({
    assessment: assessment._id,
    student: studentId,
    status: "Berlangsung",
  })
    .sort({ attemptNumber: -1 })
    .lean()
    ?? await OnlineAssessmentAttemptModel.findOne({
      assessment: assessment._id,
      student: studentId,
    })
      .sort({ attemptNumber: -1 })
      .lean();

  return { assessment, questions, attempt };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Siswa") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID asesmen tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const student = await UserModel.findOne({
      _id: session.user.id,
      role: "Siswa",
      status: "Aktif",
    }).select("classroom").lean();
    if (!student?.classroom) {
      return NextResponse.json({ message: "Akun siswa belum ditempatkan di kelas." }, { status: 403 });
    }

    const data = await getStudentAssessment(student._id, student.classroom, id);
    if (!data) {
      return NextResponse.json({ message: "Kuis atau ujian tidak ditemukan." }, { status: 404 });
    }

    const { assessment, questions, attempt } = data;
    return NextResponse.json({
      assessment: {
        id: assessment._id.toString(),
        title: assessment.title,
        type: assessment.type,
        opensAt: assessment.opensAt.toISOString(),
        closesAt: assessment.closesAt.toISOString(),
        durationMinutes: assessment.durationMinutes,
        questions: getPublicQuestions(questions),
      },
      attempt: attempt
        ? {
            attemptNumber: attempt.attemptNumber,
            status: attempt.status,
            score: attempt.score ?? null,
            startedAt: attempt.startedAt.toISOString(),
            submittedAt: attempt.submittedAt?.toISOString() ?? null,
            answers: attempt.status === "Berlangsung"
              ? publicAttemptAnswers(attempt.answers)
              : [],
          }
        : null,
    });
  } catch (error) {
    console.error("Siswa gagal memuat detail asesmen:", error);
    return NextResponse.json({ message: "Gagal memuat detail asesmen." }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Siswa") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID asesmen tidak valid." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Permintaan asesmen tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const student = await UserModel.findOne({
      _id: session.user.id,
      role: "Siswa",
      status: "Aktif",
    }).select("classroom").lean();
    if (!student?.classroom) {
      return NextResponse.json({ message: "Akun siswa belum ditempatkan di kelas." }, { status: 403 });
    }
    const data = await getStudentAssessment(student._id, student.classroom, id);
    if (!data) {
      return NextResponse.json({ message: "Kuis atau ujian tidak ditemukan." }, { status: 404 });
    }

    const { assessment, questions } = data;
    const now = new Date();
    const activeAttempt = await OnlineAssessmentAttemptModel.findOne({
      assessment: assessment._id,
      student: student._id,
      status: { $in: ["Berlangsung", "Mengumpulkan"] },
    })
      .sort({ attemptNumber: -1 })
      .lean();

    if (parsed.data.action === "start") {
      if (activeAttempt?.status === "Mengumpulkan") {
        return NextResponse.json({ message: "Jawaban sedang diproses. Muat ulang halaman." }, { status: 409 });
      }
      if (activeAttempt) {
        return NextResponse.json({
          message: "Lanjutkan asesmen.",
          attempt: {
            attemptNumber: activeAttempt.attemptNumber,
            startedAt: activeAttempt.startedAt.toISOString(),
            answers: publicAttemptAnswers(activeAttempt.answers),
          },
          questions: getPublicQuestions(questions),
        });
      }
      if (now < assessment.opensAt || now >= assessment.closesAt) {
        return NextResponse.json({ message: "Kuis atau ujian belum dibuka atau sudah ditutup." }, { status: 409 });
      }

      const previousAttempt = await OnlineAssessmentAttemptModel.findOne({
        assessment: assessment._id,
        student: student._id,
      })
        .sort({ attemptNumber: -1 })
        .select("attemptNumber")
        .lean();
      const attemptNumber = (previousAttempt?.attemptNumber ?? 0) + 1;
      try {
        const attempt = await OnlineAssessmentAttemptModel.create({
          assessment: assessment._id,
          student: student._id,
          attemptNumber,
          startedAt: now,
        });
        return NextResponse.json({
          message: "Asesmen dimulai.",
          attempt: { attemptNumber, startedAt: attempt.startedAt.toISOString(), answers: [] },
          questions: getPublicQuestions(questions),
        }, { status: 201 });
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === 11000) {
          return NextResponse.json({ message: "Percobaan baru saja dimulai. Muat ulang halaman." }, { status: 409 });
        }
        throw error;
      }
    }

    if (!activeAttempt || activeAttempt.status !== "Berlangsung") {
      return NextResponse.json({ message: "Tidak ada percobaan yang sedang berlangsung." }, { status: 409 });
    }

    const timeLimit = Math.min(
      assessment.closesAt.getTime(),
      activeAttempt.startedAt.getTime() + assessment.durationMinutes * 60_000,
    );
    const timeExpired = now.getTime() > timeLimit + 30_000;
    if (parsed.data.action === "save" && (now >= assessment.closesAt || timeExpired)) {
      return NextResponse.json({ message: "Batas waktu pengerjaan sudah berakhir." }, { status: 409 });
    }

    const submitted = parsed.data.action === "submit" && timeExpired
      ? questions.map((question) => {
          const saved = activeAttempt.answers.find(
            (answer: OnlineAssessmentAnswer) => answer.questionId.toString() === question._id.toString(),
          );
          return {
            questionId: question._id.toString(),
            ...(saved?.selectedOption !== undefined
              ? { selectedOption: saved.selectedOption }
              : {}),
            ...(saved?.textAnswer !== undefined ? { textAnswer: saved.textAnswer } : {}),
          };
        })
      : parsed.data.answers;
    const answers = normalizeAnswers(questions, submitted);
    if (!answers) {
      return NextResponse.json({ message: "Jawaban tidak sesuai dengan daftar pertanyaan." }, { status: 400 });
    }

    if (parsed.data.action === "save") {
      const saved = await OnlineAssessmentAttemptModel.findOneAndUpdate(
        { _id: activeAttempt._id, status: "Berlangsung" },
        { $set: { answers } },
        { new: true },
      );
      if (!saved) {
        return NextResponse.json({ message: "Jawaban sedang diproses. Muat ulang halaman." }, { status: 409 });
      }
      return NextResponse.json({ message: "Jawaban tersimpan." });
    }

    const totalPoints = questions.reduce((total, question) => total + question.points, 0);
    const autoEarnedPoints = questions.reduce((total, question) => {
      if (question.type !== "Pilihan Ganda") return total;
      const answer = answers.find((item) => item.questionId.equals(question._id));
      return total + (answer?.selectedOption === question.correctOption ? question.points : 0);
    }, 0);
    const hasEssay = questions.some((question) => question.type === "Esai");
    const score = hasEssay
      ? undefined
      : Math.round((autoEarnedPoints / totalPoints) * 10000) / 100;
    const lockedAttempt = await OnlineAssessmentAttemptModel.findOneAndUpdate(
      { _id: activeAttempt._id, status: "Berlangsung" },
      {
        $set: {
          status: "Mengumpulkan",
          answers,
          autoEarnedPoints,
          submittedAt: now,
          ...(score === undefined ? {} : { score }),
        },
        ...(score === undefined ? { $unset: { score: 1 } } : {}),
      },
      { new: true },
    );
    if (!lockedAttempt) {
      return NextResponse.json({ message: "Jawaban sedang diproses. Muat ulang halaman." }, { status: 409 });
    }

    const finalStatus = hasEssay ? "Menunggu Penilaian" : "Selesai";
    const completedAttempt = await OnlineAssessmentAttemptModel.findOneAndUpdate(
      { _id: lockedAttempt._id, status: "Mengumpulkan" },
      { $set: { status: finalStatus } },
      { new: true },
    );
    if (!completedAttempt) {
      return NextResponse.json({ message: "Jawaban tersimpan, tetapi status belum diperbarui." }, { status: 500 });
    }

    if (score !== undefined) {
      try {
        await syncOnlineAssessmentGrade(assessment, student._id, now);
      } catch (error) {
        console.error("Percobaan tersimpan, tetapi nilai transkrip gagal diperbarui:", error);
        return NextResponse.json({
          message: "Jawaban tersimpan, tetapi nilai transkrip gagal diperbarui. Hubungi Guru.",
          score,
        }, { status: 500 });
      }
    }

    return NextResponse.json({
      message: hasEssay
        ? "Jawaban tersimpan dan menunggu penilaian Guru."
        : "Jawaban berhasil dikumpulkan.",
      score: score ?? null,
      status: finalStatus,
      attemptNumber: completedAttempt.attemptNumber,
    });
  } catch (error) {
    console.error("Siswa gagal mengirim asesmen:", error);
    return NextResponse.json({ message: "Gagal menyimpan asesmen." }, { status: 500 });
  }
}
