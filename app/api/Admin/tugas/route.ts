import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  SubjectModel,
  TaskModel,
  TaskSubmissionModel,
  UserModel,
  taskStatuses,
} from "@/models";

const createTaskSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(1).max(5000),
  classroom: z.string().regex(/^[\da-f]{24}$/i),
  subject: z.string().regex(/^[\da-f]{24}$/i),
  teacher: z.string().regex(/^[\da-f]{24}$/i),
  dueAt: z.string().refine((value) => Number.isFinite(Date.parse(value)), {
    message: "Tanggal deadline tidak valid.",
  }),
  status: z.enum(taskStatuses),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    await connectToDatabase();
    const [tasks, classrooms, subjects, teachers] = await Promise.all([
      TaskModel.find().sort({ dueAt: 1, createdAt: -1 }).lean(),
      ClassroomModel.find().select("_id name academicYear status").sort({ name: 1 }).lean(),
      SubjectModel.find().select("_id name status").sort({ name: 1 }).lean(),
      UserModel.find({ role: "Guru" }).select("_id name status").sort({ name: 1 }).lean(),
    ]);
    const taskIds = tasks.map((task) => task._id);
    const [students, submissions] = await Promise.all([
      UserModel.find({ role: "Siswa", status: "Aktif" })
        .select("_id name nisn classroom")
        .sort({ name: 1 })
        .lean(),
      taskIds.length > 0
        ? TaskSubmissionModel.find({ task: { $in: taskIds } })
            .select("task student status completedAt")
            .lean()
        : [],
    ]);

    const classroomsById = new Map(
      classrooms.map((classroom) => [classroom._id.toString(), classroom.name]),
    );
    const subjectsById = new Map(subjects.map((subject) => [subject._id.toString(), subject.name]));
    const teachersById = new Map(teachers.map((teacher) => [teacher._id.toString(), teacher.name]));
    const submissionsByStudentAndTask = new Map(
      submissions.map((submission) => [
        `${submission.task.toString()}:${submission.student.toString()}`,
        submission,
      ]),
    );

    return NextResponse.json({
      tasks: tasks.map((task) => ({
        id: task._id.toString(),
        title: task.title,
        description: task.description,
        dueAt: task.dueAt.toISOString(),
        status: task.status,
        classroom: classroomsById.get(task.classroom.toString()) ?? "Kelas tidak tersedia",
        subject: subjectsById.get(task.subject.toString()) ?? "Mata pelajaran tidak tersedia",
        teacher: teachersById.get(task.teacher.toString()) ?? "Guru tidak tersedia",
        students: students
          .filter((student) => student.classroom?.toString() === task.classroom.toString())
          .map((student) => {
            const submission = submissionsByStudentAndTask.get(
              `${task._id.toString()}:${student._id.toString()}`,
            );
            return {
              id: student._id.toString(),
              name: student.name,
              nisn: student.nisn ?? "",
              status: submission?.status ?? "Belum Selesai",
              completedAt: submission?.completedAt?.toISOString() ?? null,
            };
          }),
      })),
      options: {
        classrooms: classrooms
          .filter((classroom) => classroom.status === "Aktif")
          .map((classroom) => ({
            id: classroom._id.toString(),
            name: classroom.name,
            academicYear: classroom.academicYear,
          })),
        subjects: subjects
          .filter((subject) => subject.status === "Aktif")
          .map((subject) => ({ id: subject._id.toString(), name: subject.name })),
        teachers: teachers
          .filter((teacher) => teacher.status === "Aktif")
          .map((teacher) => ({ id: teacher._id.toString(), name: teacher.name })),
        students: students.map((student) => ({
          id: student._id.toString(),
          name: student.name,
          nisn: student.nisn ?? "",
          classroomId: student.classroom?.toString() ?? "",
          classroom: student.classroom
            ? classroomsById.get(student.classroom.toString()) ?? "Kelas tidak tersedia"
            : "",
        })),
      },
    });
  } catch (error) {
    console.error("Gagal memuat tugas:", error);
    return NextResponse.json({ message: "Gagal memuat tugas dari database." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Data tugas tidak valid." },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();
    const [classroom, subject, teacher] = await Promise.all([
      ClassroomModel.findOne({ _id: parsed.data.classroom, status: "Aktif" }).lean(),
      SubjectModel.findOne({ _id: parsed.data.subject, status: "Aktif" }).lean(),
      UserModel.findOne({ _id: parsed.data.teacher, role: "Guru", status: "Aktif" }).lean(),
    ]);

    if (!classroom || !subject || !teacher) {
      return NextResponse.json(
        { message: "Pilih kelas, mata pelajaran, dan guru yang masih aktif." },
        { status: 400 },
      );
    }

    const task = await TaskModel.create({
      ...parsed.data,
      classroom: classroom._id,
      subject: subject._id,
      teacher: teacher._id,
      dueAt: new Date(parsed.data.dueAt),
      academicYear: classroom.academicYear,
    });

    return NextResponse.json(
      { id: task._id.toString(), message: "Tugas berhasil ditambahkan." },
      { status: 201 },
    );
  } catch (error) {
    console.error("Gagal membuat tugas:", error);
    return NextResponse.json({ message: "Gagal menyimpan tugas." }, { status: 500 });
  }
}
