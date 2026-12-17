import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import {
  StudentMaterials,
  type StudentMaterialsData,
} from "@/components/siswa/student-materials";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import {
  ClassroomModel,
  LearningMaterialModel,
  StudentMaterialProgressModel,
  SubjectModel,
  UserModel,
} from "@/models";

export default async function StudentMaterialsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "Siswa") {
    redirect(session?.user.role === "Admin" ? "/admin" : session ? "/portal" : "/login");
  }
  if (!Types.ObjectId.isValid(session.user.id)) {
    redirect("/login");
  }

  await connectToDatabase();
  const studentId = new Types.ObjectId(session.user.id);
  const student = await UserModel.findOne({
    _id: studentId,
    role: "Siswa",
    status: "Aktif",
  })
    .select("classroom")
    .lean();
  if (!student) {
    redirect("/login");
  }

  const classroom = student.classroom
    ? await ClassroomModel.findOne({ _id: student.classroom, status: "Aktif" })
        .select("name academicYear")
        .lean()
    : null;
  const materialFilter = {
    status: "Aktif" as const,
    $or: classroom
      ? [{ classroom: classroom._id }, { classroom: { $exists: false } }]
      : [{ classroom: { $exists: false } }],
  };
  const materials = await LearningMaterialModel.find(materialFilter)
    .sort({ createdAt: -1 })
    .lean();
  const materialIds = materials.map((material) => material._id);
  const subjectIds = [...new Set(materials.map((material) => material.subject.toString()))];
  const teacherIds = [...new Set(materials.map((material) => material.teacher.toString()))];
  const [progressRecords, subjects, teachers] = materialIds.length
    ? await Promise.all([
        StudentMaterialProgressModel.find({
          student: studentId,
          material: { $in: materialIds },
        }).lean(),
        SubjectModel.find({ _id: { $in: subjectIds } }).select("name code category").lean(),
        UserModel.find({ _id: { $in: teacherIds } }).select("name").lean(),
      ])
    : [[], [], []];

  const progressByMaterial = new Map(
    progressRecords.map((record) => [record.material.toString(), record]),
  );
  const subjectsById = new Map(
    subjects.map((subject) => [
      subject._id.toString(),
      { name: subject.name, code: subject.code, category: subject.category },
    ]),
  );
  const teachersById = new Map(teachers.map((teacher) => [teacher._id.toString(), teacher.name]));
  const now = new Date().getTime();
  const recentCutoff = now - 7 * 24 * 60 * 60 * 1000;

  const data: StudentMaterialsData = {
    student: session.user.name ?? "Siswa",
    classroom: classroom?.name ?? "Belum ditempatkan",
    academicYear: classroom?.academicYear ?? "Tahun ajaran belum ditentukan",
    materials: materials.map((material) => {
      const subject = subjectsById.get(material.subject.toString());
      const progress = progressByMaterial.get(material._id.toString());
      return {
        id: material._id.toString(),
        title: material.title,
        description: material.description,
        subject: subject?.name ?? "Mata pelajaran",
        subjectCode: subject?.code ?? "",
        category: subject?.category ?? "Umum",
        teacher: teachersById.get(material.teacher.toString()) ?? "Guru",
        fileType: material.fileType,
        fileUrl: material.fileUrl,
        durationMinutes: material.durationMinutes ?? null,
        createdAt: material.createdAt.toISOString(),
        progress: progress?.status ?? "Belum Dipelajari",
        bookmarked: progress?.bookmarked ?? false,
      };
    }),
    recentCount: materials.filter(
      (material) => material.createdAt.getTime() >= recentCutoff,
    ).length,
  };

  return <StudentMaterials data={data} />;
}
