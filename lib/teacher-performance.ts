import { connectToDatabase } from "@/lib/mongoodb";
import { formatSchoolDate, getActiveSchoolYear } from "@/lib/school-calendar";
import {
  AttendanceRecordModel,
  ClassroomModel,
  LearningMaterialModel,
  UserModel,
} from "@/models";

export type TeacherPerformanceStatus =
  | "Sangat Baik"
  | "Baik"
  | "Perlu Perhatian"
  | "Belum ada data";

export interface TeacherPerformanceRow {
  id: string;
  name: string;
  nip: string;
  attendanceRate: number | null;
  attendanceRecords: number;
  materialCount: number;
  status: TeacherPerformanceStatus;
}

export interface TeacherPerformanceData {
  academicYear: string;
  generatedAt: string;
  teachers: TeacherPerformanceRow[];
  teacherCount: number;
  attendanceRate: number | null;
  attendanceRecordCount: number;
  materialCount: number;
}

export async function getTeacherPerformanceData(
  now = new Date(),
): Promise<TeacherPerformanceData> {
  await connectToDatabase();
  const [activeClassrooms, teachers] = await Promise.all([
    ClassroomModel.find({ status: "Aktif" }).select("_id academicYear").lean(),
    UserModel.find({ role: "Guru", status: "Aktif" })
      .select("_id name nip")
      .sort({ name: 1 })
      .lean(),
  ]);
  const academicYear = getActiveSchoolYear(
    activeClassrooms.map((classroom) => classroom.academicYear),
    now,
  );
  const academicYearStart = Number(academicYear.match(/^\d{4}/)?.[0] ?? 0);
  const classroomIds = activeClassrooms
    .filter((classroom) => classroom.academicYear === academicYear)
    .map((classroom) => classroom._id);
  const teacherIds = teachers.map((teacher) => teacher._id);

  const [attendanceRows, materialRows] =
    teacherIds.length && classroomIds.length
      ? await Promise.all([
          AttendanceRecordModel.aggregate<{
            _id: typeof teacherIds[number];
            total: number;
            present: number;
          }>([
            {
              $match: {
                teacher: { $in: teacherIds },
                classroom: { $in: classroomIds },
                date: {
                  $gte: `${academicYearStart}-07-01`,
                  $lte: formatSchoolDate(now),
                },
              },
            },
            {
              $group: {
                _id: "$teacher",
                total: { $sum: 1 },
                present: { $sum: { $cond: [{ $eq: ["$status", "Hadir"] }, 1, 0] } },
              },
            },
          ]),
          LearningMaterialModel.aggregate<{
            _id: typeof teacherIds[number];
            total: number;
          }>([
            {
              $match: {
                teacher: { $in: teacherIds },
                academicYear,
              },
            },
            { $group: { _id: "$teacher", total: { $sum: 1 } } },
          ]),
        ])
      : [[], []];

  const attendanceByTeacher = new Map(
    attendanceRows.map((row) => [row._id.toString(), row]),
  );
  const materialsByTeacher = new Map(
    materialRows.map((row) => [row._id.toString(), row.total]),
  );
  const rows: TeacherPerformanceRow[] = teachers.map((teacher) => {
    const attendance = attendanceByTeacher.get(teacher._id.toString());
    const attendanceRate = attendance
      ? Math.round((attendance.present / attendance.total) * 100)
      : null;
    return {
      id: teacher._id.toString(),
      name: teacher.name,
      nip: teacher.nip ?? "",
      attendanceRate,
      attendanceRecords: attendance?.total ?? 0,
      materialCount: materialsByTeacher.get(teacher._id.toString()) ?? 0,
      status:
        attendanceRate === null
          ? "Belum ada data"
          : attendanceRate >= 95
            ? "Sangat Baik"
            : attendanceRate >= 90
              ? "Baik"
              : "Perlu Perhatian",
    };
  });
  const attendanceRecordCount = rows.reduce(
    (total, teacher) => total + teacher.attendanceRecords,
    0,
  );
  const presentRecordCount = attendanceRows.reduce(
    (total, teacher) => total + teacher.present,
    0,
  );

  return {
    academicYear,
    generatedAt: now.toISOString(),
    teachers: rows,
    teacherCount: rows.length,
    attendanceRate: attendanceRecordCount
      ? Math.round((presentRecordCount / attendanceRecordCount) * 100)
      : null,
    attendanceRecordCount,
    materialCount: rows.reduce((total, teacher) => total + teacher.materialCount, 0),
  };
}
