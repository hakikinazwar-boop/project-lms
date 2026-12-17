export const gradeComponents = [
  "Tugas & Jobsheet",
  "Kuis & Responsif",
  "Praktik Lab",
  "Sumatif PTS",
] as const;

export type GradeComponent = (typeof gradeComponents)[number];

export const gradeComponentWeights: Record<GradeComponent, number> = {
  "Tugas & Jobsheet": 25,
  "Kuis & Responsif": 15,
  "Praktik Lab": 35,
  "Sumatif PTS": 25,
};

export function resolveGradeComponent(
  component: string | undefined,
  type: string,
): GradeComponent {
  const knownComponent = gradeComponents.find((item) => item === component);
  if (knownComponent) return knownComponent;
  if (type === "Proyek") return "Praktik Lab";
  if (type === "Ujian") return "Sumatif PTS";
  return "Tugas & Jobsheet";
}

export function calculateWeightedGrade(
  grades: { component: GradeComponent; score: number }[],
): number | null {
  const grouped = new Map<GradeComponent, number[]>();
  for (const grade of grades) {
    grouped.set(grade.component, [...(grouped.get(grade.component) ?? []), grade.score]);
  }

  let weightedTotal = 0;
  let availableWeight = 0;
  for (const [component, scores] of grouped) {
    const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const weight = gradeComponentWeights[component];
    weightedTotal += average * weight;
    availableWeight += weight;
  }
  return availableWeight ? weightedTotal / availableWeight : null;
}

export function roundGrade(score: number): number {
  return Math.round(score * 100) / 100;
}
