import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  OnlineAssessmentAttemptModel,
  OnlineAssessmentModel,
  UserModel,
} from "@/models";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Siswa") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const student = await UserModel.findOne({
      _id: session.user.id,
      role: "Siswa",
      status: "Aktif",
    }).select("classroom").lean();
    if (!student?.classroom) {
      return NextResponse.json({ assessments: [] });
    }

    const assessments = await OnlineAssessmentModel.find({
      classroom: student.classroom,
      status: "Aktif",
    })
      .select("title description type subject opensAt closesAt durationMinutes questions")
      .sort({ opensAt: -1 })
      .lean();
    const attempts = assessments.length
      ? await OnlineAssessmentAttemptModel.find({
          student: student._id,
          assessment: { $in: assessments.map((assessment) => assessment._id) },
        })
          .select("assessment attemptNumber status score startedAt submittedAt")
          .sort({ attemptNumber: 1 })
          .lean()
      : [];
    const attemptsByAssessment = new Map<string, typeof attempts>();
    for (const attempt of attempts) {
      const assessmentId = attempt.assessment.toString();
      attemptsByAssessment.set(assessmentId, [
        ...(attemptsByAssessment.get(assessmentId) ?? []),
        attempt,
      ]);
    }

    return NextResponse.json({
      assessments: assessments.map((assessment) => {
        const assessmentAttempts = attemptsByAssessment.get(assessment._id.toString()) ?? [];
        const activeAttempt = assessmentAttempts.find(
          (attempt) => attempt.status === "Berlangsung",
        );
        const latestAttempt = activeAttempt ?? assessmentAttempts.at(-1);
        const completedScores = assessmentAttempts
          .filter((attempt) => attempt.status === "Selesai" && attempt.score !== undefined)
          .map((attempt) => attempt.score ?? 0);
        return {
          id: assessment._id.toString(),
          title: assessment.title,
          description: assessment.description,
          type: assessment.type,
          subjectId: assessment.subject.toString(),
          opensAt: assessment.opensAt.toISOString(),
          closesAt: assessment.closesAt.toISOString(),
          durationMinutes: assessment.durationMinutes,
          questionCount: assessment.questions.length,
          attemptCount: assessmentAttempts.length,
          averageScore: completedScores.length
            ? Math.round(
                (completedScores.reduce((total, score) => total + score, 0) /
                  completedScores.length) *
                  100,
              ) / 100
            : null,
          attempt: latestAttempt
            ? {
                attemptNumber: latestAttempt.attemptNumber,
                status: latestAttempt.status,
                score: latestAttempt.score ?? null,
                startedAt: latestAttempt.startedAt.toISOString(),
                submittedAt: latestAttempt.submittedAt?.toISOString() ?? null,
              }
            : null,
        };
      }),
    });
  } catch (error) {
    console.error("Siswa gagal memuat daftar asesmen:", error);
    return NextResponse.json({ message: "Gagal memuat kuis dan ujian." }, { status: 500 });
  }
}
