export const GRADE_OPTIONS = [
  { value: 'S', label: 'S조 (자강)' },
  { value: 'SA', label: 'SA조 (준자강)' },
  { value: 'A', label: 'A조' },
  { value: 'B', label: 'B조' },
  { value: 'C', label: 'C조' },
  { value: 'D', label: 'D조' },
  { value: 'E', label: 'E조 (초심)' },
  { value: 'F', label: 'F조 (왕초심)' },
];

export function gradeLabel(code: string | null | undefined): string {
  if (!code) return '';
  const map: Record<string, string> = {
    S: 'S조(자강)', SA: 'SA조(준자강)',
    A: 'A조', B: 'B조', C: 'C조', D: 'D조',
    E: 'E조(초심)', F: 'F조(왕초심)',
  };
  return map[code] ?? `${code}조`;
}
