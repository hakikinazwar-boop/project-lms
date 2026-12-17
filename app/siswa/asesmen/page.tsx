import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { StudentAssessments } from "@/components/siswa/student-assessments";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  OnlineAssessmentAttemptModel,
  OnlineAssessmentModel,
  SubjectModel,
  UserModel,
} from "@/models";

export default async function StudentAssessmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Siswa") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const student = await UserModel.findOne({
    _id: new Types.ObjectId(session.user.id),
    role: "Siswa",
    status: "Aktif",
  }).select("classroom").lean();
  if (!student) {
    redirect("/login");
  }
  if (!student.classroom) {
    return (
      <StudentAssessments
        assessments={[]}
        emptyMessage="Akun belum ditempatkan di kelas. Hubungi Admin agar kuis dan ujian dapat ditampilkan."
      />
    );
  }

  const assessments = await OnlineAssessmentModel.find({
    classroom: student.classroom,
    status: "Aktif",
  }).sort({ opensAt: -1 }).lean();
  const [subjects, attempts] = assessments.length
    ? await Promise.all([
        SubjectModel.find({ _id: { $in: [...new Set(assessments.map((item) => item.subject))] } })
          .select("name")
          .lean(),
        OnlineAssessmentAttemptModel.find({
          student: student._id,
          assessment: { $in: assessments.map((item) => item._id) },
        })
          .select("assessment attemptNumber status score startedAt submittedAt")
          .sort({ attemptNumber: 1 })
          .lean(),
      ])
    : [[], []];
  const subjectNames = new Map(subjects.map((item) => [item._id.toString(), item.name]));
  const attemptsByAssessment = new Map<string, typeof attempts>();
  for (const attempt of attempts) {
    const assessmentId = attempt.assessment.toString();
    attemptsByAssessment.set(assessmentId, [
      ...(attemptsByAssessment.get(assessmentId) ?? []),
      attempt,
    ]);
  }

  return (
    <StudentAssessments
      assessments={assessments.map((assessment) => {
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
          subject: subjectNames.get(assessment.subject.toString()) ?? "Mata pelajaran",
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
      })}
    />
  );
}
