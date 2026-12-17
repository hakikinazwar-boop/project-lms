export function getCurrentSchoolYear(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  const year = Number(parts.find((item) => item.type === "year")?.value);
  const month = Number(parts.find((item) => item.type === "month")?.value);
  const startYear = month >= 7 ? year : year - 1;
  return `${startYear}/${startYear + 1}`;
}

export function getActiveSchoolYear(availableYears: string[], date: Date) {
  const currentYear = getCurrentSchoolYear(date);
  if (availableYears.includes(currentYear)) return currentYear;
  return [...availableYears].sort((a, b) => {
    const yearA = Number(a.match(/^\d{4}/)?.[0] ?? 0);
    const yearB = Number(b.match(/^\d{4}/)?.[0] ?? 0);
    return yearB - yearA;
  })[0] ?? currentYear;
}

export function formatSchoolDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
