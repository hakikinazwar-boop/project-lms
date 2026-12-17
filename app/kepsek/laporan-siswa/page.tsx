import { StudentPerformanceReport } from "@/components/kepsek/student-performance-report";
import { getStudentPerformanceData } from "@/lib/student-performance";

export default async function PrincipalStudentReportPage() {
  const data = await getStudentPerformanceData();
  return <StudentPerformanceReport data={data} />;
}
