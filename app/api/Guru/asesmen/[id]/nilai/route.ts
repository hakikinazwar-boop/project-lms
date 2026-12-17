import { Types } from "mongoose";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { syncOnlineAssessmentGrade } from "@/lib/online-assessment-grades";
import {
  OnlineAssessmentAttemptModel,
  OnlineAssessmentModel,
  type OnlineAssessmentAnswer,
  type OnlineAssessmentQuestion,
  UserModel,
} from "@/models";

const gradeSchema = z.object({
  attemptId: z.string().regex(/^[\da-f]{24}$/i),
  essayAnswers: z.array(
    z.object({
      questionId: z.string().regex(/^[\da-f]{24}$/i),
      pointsAwarded: z.number().min(0),
      feedback: z.string().trim().max(1000).default(""),
    }),
  ).min(1).max(50),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Guru") {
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
  const parsed = gradeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Penilaian esai tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const [teacher, assessment, attempt] = await Promise.all([
      UserModel.findOne({ _id: session.user.id, role: "Guru", status: "Aktif" }).select("_id").lean(),
      OnlineAssessmentModel.findOne({ _id: id, teacher: session.user.id }).lean(),
      OnlineAssessmentAttemptModel.findById(parsed.data.attemptId).lean(),
    ]);
    if (!teacher) {
      return NextResponse.json({ message: "Akun Guru tidak aktif." }, { status: 403 });
    }
    if (!assessment) {
      return NextResponse.json({ message: "Asesmen tidak ditemukan." }, { status: 404 });
    }
    if (!attempt || attempt.assessment.toString() !== assessment._id.toString()) {
      return NextResponse.json({ message: "Percobaan siswa tidak ditemukan." }, { status: 404 });
    }
    if (!["Menunggu Penilaian", "Selesai"].includes(attempt.status)) {
      return NextResponse.json({ message: "Percobaan ini belum siap dinilai." }, { status: 409 });
    }

    const questions: (OnlineAssessmentQuestion & { _id: Types.ObjectId })[] = assessment.questions;
    const essayQuestions = questions.filter((question) => question.type === "Esai");
    const gradeByQuestion = new Map(
      parsed.data.essayAnswers.map((answer) => [answer.questionId, answer]),
    );
    if (
      gradeByQuestion.size !== essayQuestions.length ||
      parsed.data.essayAnswers.length !== essayQuestions.length ||
      essayQuestions.some((question) => {
        const grade = gradeByQuestion.get(question._id.toString());
        return !grade || grade.pointsAwarded > question.points;
      })
    ) {
      return NextResponse.json(
        { message: "Berikan nilai valid untuk setiap jawaban esai." },
        { status: 400 },
      );
    }

    const answers: OnlineAssessmentAnswer[] = questions.map((question) => {
      const saved = attempt.answers.find(
        (answer: OnlineAssessmentAnswer) => answer.questionId.toString() === question._id.toString(),
      );
      if (question.type !== "Esai" || !saved) {
        return saved ?? { questionId: question._id, selectedOption: null };
      }
      const grade = gradeByQuestion.get(question._id.toString());
      return {
        ...saved,
        pointsAwarded: grade?.pointsAwarded,
        feedback: grade?.feedback ?? "",
      };
    });

    const totalPoints = questions.reduce((total, question) => total + question.points, 0);
    const earnedPoints = questions.reduce((total, question) => {
      const answer = answers.find((item) => item.questionId.equals(question._id));
      if (question.type === "Esai") {
        return total + (answer?.pointsAwarded ?? 0);
      }
      return total + (answer?.selectedOption === question.correctOption ? question.points : 0);
    }, 0);
    const score = Math.round((earnedPoints / totalPoints) * 10000) / 100;
    const submitted = await OnlineAssessmentAttemptModel.findOneAndUpdate(
      {
        _id: attempt._id,
        status: { $in: ["Menunggu Penilaian", "Selesai"] },
      },
      { $set: { answers, score, status: "Selesai" } },
      { new: true, runValidators: true },
    );
    if (!submitted) {
      return NextResponse.json({ message: "Percobaan berubah. Muat ulang halaman." }, { status: 409 });
    }

    try {
      const averageScore = await syncOnlineAssessmentGrade(assessment, attempt.student);
      return NextResponse.json({
        message: "Penilaian esai tersimpan.",
        score,
        averageScore,
      });
    } catch (error) {
      console.error("Nilai esai tersimpan, tetapi rekap transkrip gagal diperbarui:", error);
      return NextResponse.json(
        { message: "Nilai tersimpan, tetapi rekap transkrip gagal diperbarui." },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("Guru gagal menilai jawaban esai:", error);
    return NextResponse.json({ message: "Gagal menyimpan penilaian esai." }, { status: 500 });
  }
}
