import { GradeGeneration } from "@/components/kurikulum/grade-generation";
import {
  getCurriculumGradeOptions,
  getCurriculumGradePreview,
} from "@/lib/curriculum-grade-generation";

export default async function GenerateNilaiPage() {
  const options = await getCurriculumGradeOptions();
  const initialPreview =
    options.subjects.length && options.classrooms.length
      ? await getCurriculumGradePreview(
          options.subjects[0].id,
          options.classrooms[0].id,
          options.currentSemester,
        )
      : null;

  return <GradeGeneration options={options} initialPreview={initialPreview} />;
}
