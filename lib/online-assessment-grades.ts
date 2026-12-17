import { Types } from "mongoose";
import { GradeModel, OnlineAssessmentAttemptModel } from "@/models";
import type { OnlineAssessmentType } from "@/models";

type AssessmentGradeContext = {
  _id: Types.ObjectId;
  title: string;
  type: OnlineAssessmentType;
  teacher: Types.ObjectId;
  classroom: Types.ObjectId;
  subject: Types.ObjectId;
  academicYear: string;
};

export async function syncOnlineAssessmentGrade(
  assessment: AssessmentGradeContext,
  studentId: Types.ObjectId,
  now = new Date(),
) {
  const completedAttempts = await OnlineAssessmentAttemptModel.find({
    assessment: assessment._id,
    student: studentId,
    status: "Selesai",
    score: { $exists: true },
  })
    .select("score")
    .lean();
  if (!completedAttempts.length) {
    return null;
  }

  const average =
    completedAttempts.reduce((total, attempt) => total + (attempt.score ?? 0), 0) /
    completedAttempts.length;
  const score = Math.round(average * 100) / 100;
  const month = now.getMonth() + 1;
  const semester = month >= 7 ? 1 : 2;
  const title = `${assessment.type}: ${assessment.title}`;

  await GradeModel.findOneAndUpdate(
    {
      student: studentId,
      subject: assessment.subject,
      teacher: assessment.teacher,
      classroom: assessment.classroom,
      title,
      semester,
      academicYear: assessment.academicYear,
    },
    {
      $set: {
        type: assessment.type === "Ujian" ? "Ujian" : "Tugas",
        component: assessment.type === "Ujian" ? "Sumatif PTS" : "Kuis & Responsif",
        score,
        assessedAt: now,
      },
      $setOnInsert: {
        student: studentId,
        subject: assessment.subject,
        teacher: assessment.teacher,
        classroom: assessment.classroom,
        title,
        semester,
        academicYear: assessment.academicYear,
      },
    },
    { upsert: true, runValidators: true, new: true },
  );

  return score;
}
