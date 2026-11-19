import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  GradeModel,
  ScheduleModel,
  SubjectModel,
  TeachingAssignmentModel,
  UserModel,
} from "@/models";
import { TeacherDirectory } from "@/components/kurikulum/teacher-directory";

export default async function KurikulumGuruPage() {
  await connectToDatabase();
  const [teacherRecords, activeClassCount, gradeCount, subjects, classrooms] = await Promise.all([
    UserModel.find({ role: "Guru" })
      .select("name email nip status")
      .sort({ name: 1 })
      .lean(),
    ClassroomModel.countDocuments({ status: "Aktif" }),
    GradeModel.countDocuments(),
    SubjectModel.find().select("name category").sort({ name: 1 }).lean(),
    ClassroomModel.find().select("name").sort({ name: 1 }).lean(),
  ]);

  const teacherIds = teacherRecords.map((teacher) => teacher._id);
  const [assignments, schedules] = await Promise.all([
    TeachingAssignmentModel.find({ teacher: { $in: teacherIds } })
      .select("teacher subject classroom")
      .lean(),
    ScheduleModel.find({ teacher: { $in: teacherIds } })
      .select("teacher subject classroom")
      .lean(),
  ]);

  const subjectById = new Map(subjects.map((subject) => [
    subject._id.toString(),
    { id: subject._id.toString(), name: subject.name, category: subject.category },
  ]));
  const classroomById = new Map(classrooms.map((classroom) => [
    classroom._id.toString(),
    classroom.name,
  ]));
  const subjectsByTeacher = new Map<string, Set<string>>();
  const classroomsByTeacher = new Map<string, Set<string>>();

  for (const assignment of [...assignments, ...schedules]) {
    const teacherId = assignment.teacher.toString();
    const subjectId = assignment.subject.toString();
    const classroomId = assignment.classroom.toString();
    if (subjectById.has(subjectId)) {
      const assignedSubjects = subjectsByTeacher.get(teacherId) ?? new Set<string>();
      assignedSubjects.add(subjectId);
      subjectsByTeacher.set(teacherId, assignedSubjects);
    }
    if (classroomById.has(classroomId)) {
      const assignedClassrooms = classroomsByTeacher.get(teacherId) ?? new Set<string>();
      assignedClassrooms.add(classroomId);
      classroomsByTeacher.set(teacherId, assignedClassrooms);
    }
  }

  const teachers = teacherRecords.map((teacher) => ({
    id: teacher._id.toString(),
    name: teacher.name,
    email: teacher.email,
    nip: teacher.nip ?? "",
    status: teacher.status,
    subjects: [...(subjectsByTeacher.get(teacher._id.toString()) ?? [])]
      .map((id) => subjectById.get(id))
      .filter((subject): subject is { id: string; name: string; category: string } => Boolean(subject)),
    classrooms: [...(classroomsByTeacher.get(teacher._id.toString()) ?? [])]
      .map((id) => classroomById.get(id))
      .filter((name): name is string => Boolean(name)),
  }));

  return (
    <TeacherDirectory
      teachers={teachers}
      subjectOptions={subjects.map((subject) => ({
        id: subject._id.toString(),
        name: subject.name,
        category: subject.category,
      }))}
      stats={{
        totalTeachers: teacherRecords.length,
        activeClasses: activeClassCount,
        recordedGrades: gradeCount,
      }}
    />
  );
}
