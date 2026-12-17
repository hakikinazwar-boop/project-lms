import { TeacherPerformanceReport } from "@/components/kepsek/teacher-performance-report";
import { getTeacherPerformanceData } from "@/lib/teacher-performance";

export default async function PrincipalTeacherReportPage() {
  const data = await getTeacherPerformanceData();
  return <TeacherPerformanceReport data={data} />;
}
