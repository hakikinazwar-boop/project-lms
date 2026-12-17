import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { TeacherAssessments } from "@/components/guru/teacher-assessments";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  OnlineAssessmentAttemptModel,
  OnlineAssessmentModel,
  type OnlineAssessmentAnswer,
  type OnlineAssessmentQuestion,
  ScheduleModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";

export default async function TeacherAssessmentsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Guru") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const teacherId = new Types.ObjectId(session.user.id);
  const [teacher, assignments, schedules, assessments] = await Promise.all([
    UserModel.findOne({ _id: teacherId, role: "Guru", status: "Aktif" }).select("name").lean(),
    TeachingAssignmentModel.find({ teacher: teacherId }).lean(),
    ScheduleModel.find({ teacher: teacherId }).lean(),
    OnlineAssessmentModel.find({ teacher: teacherId }).sort({ createdAt: -1 }).limit(100).lean(),
  ]);
  if (!teacher) {
    redirect("/login");
  }

  const assignmentPairs = new Map<string, { classroomId: string; subjectId: string }>();
  for (const assignment of [...assignments, ...schedules]) {
    assignmentPairs.set(`${assignment.classroom.toString()}:${assignment.subject.toString()}`, {
      classroomId: assignment.classroom.toString(),
      subjectId: assignment.subject.toString(),
    });
  }
  const classroomIds = [
    ...new Set([
      ...[...assignmentPairs.values()].map((item) => item.classroomId),
      ...assessments.map((item) => item.classroom.toString()),
    ]),
  ];
  const subjectIds = [
    ...new Set([
      ...[...assignmentPairs.values()].map((item) => item.subjectId),
      ...assessments.map((item) => item.subject.toString()),
    ]),
  ];
  const assessmentIds = assessments.map((item) => item._id);
  const [classrooms, subjects, attempts] = await Promise.all([
    classroomIds.length
      ? ClassroomModel.find({ _id: { $in: classroomIds }, status: "Aktif" }).select("name").lean()
      : [],
    subjectIds.length
      ? SubjectModel.find({ _id: { $in: subjectIds }, status: "Aktif" }).select("name").lean()
      : [],
    assessmentIds.length
      ? OnlineAssessmentAttemptModel.find({ assessment: { $in: assessmentIds } })
          .select("assessment student attemptNumber status score submittedAt answers")
          .sort({ submittedAt: -1 })
          .lean()
      : [],
  ]);
  const classroomNames = new Map(classrooms.map((item) => [item._id.toString(), item.name]));
  const subjectNames = new Map(subjects.map((item) => [item._id.toString(), item.name]));
  const availableAssignments = [...assignmentPairs.values()]
    .map((item) => ({
      ...item,
      classroom: classroomNames.get(item.classroomId),
      subject: subjectNames.get(item.subjectId),
    }))
    .filter((item): item is typeof item & { classroom: string; subject: string } =>
      Boolean(item.classroom && item.subject),
    );
  const studentIds = [...new Set(attempts.map((attempt) => attempt.student.toString()))];
  const students = studentIds.length
    ? await UserModel.find({ _id: { $in: studentIds }, role: "Siswa" })
        .select("name")
        .lean()
    : [];
  const studentNames = new Map(students.map((student) => [student._id.toString(), student.name]));
  const attemptsByAssessment = new Map<string, typeof attempts>();
  for (const attempt of attempts) {
    const assessmentId = attempt.assessment.toString();
    attemptsByAssessment.set(assessmentId, [
      ...(attemptsByAssessment.get(assessmentId) ?? []),
      attempt,
    ]);
  }
  const questionsByAssessment = new Map(
    assessments.map((assessment) => [
      assessment._id.toString(),
      assessment.questions as (OnlineAssessmentQuestion & { _id: Types.ObjectId })[],
    ]),
  );

  return (
    <TeacherAssessments
      teacher={teacher.name}
      assignments={availableAssignments}
      assessments={assessments.map((assessment) => ({
        id: assessment._id.toString(),
        title: assessment.title,
        type: assessment.type,
        classroom: classroomNames.get(assessment.classroom.toString()) ?? "Kelas tidak tersedia",
        subject: subjectNames.get(assessment.subject.toString()) ?? "Mata pelajaran tidak tersedia",
        opensAt: assessment.opensAt.toISOString(),
        closesAt: assessment.closesAt.toISOString(),
        durationMinutes: assessment.durationMinutes,
        questionCount: assessment.questions.length,
        essayQuestions: (questionsByAssessment.get(assessment._id.toString()) ?? [])
          .filter((question) => question.type === "Esai")
          .map((question) => ({
            id: question._id.toString(),
            prompt: question.prompt,
            points: question.points,
          })),
        results: (attemptsByAssessment.get(assessment._id.toString()) ?? []).map((attempt) => ({
          id: attempt._id.toString(),
          attemptNumber: attempt.attemptNumber,
          student: studentNames.get(attempt.student.toString()) ?? "Siswa tidak tersedia",
          status: attempt.status,
          score: attempt.score ?? null,
          submittedAt: attempt.submittedAt?.toISOString() ?? null,
          answers: attempt.answers.map((answer: OnlineAssessmentAnswer) => ({
            questionId: answer.questionId.toString(),
            textAnswer: answer.textAnswer ?? "",
            pointsAwarded: answer.pointsAwarded ?? null,
            feedback: answer.feedback ?? "",
          })),
        })),
      }))}
    />
  );
}
