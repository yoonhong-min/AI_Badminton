/**
 * 승급 여부 계산
 * - cutoff가 설정되어 있으면 해당 순위 이하 → 승급
 * - 기본값: 15팀 이하 → 2등까지, 16팀 이상 → 3등까지
 * - rankNo 0 또는 null → 미입상 → 승급 아님
 */
export function calcPromotion(
  rankNo: number | null | undefined,
  teamCount: number | null | undefined,
  cutoff?: number | null,
): boolean {
  if (!rankNo || rankNo <= 0) return false;
  if (cutoff != null) return rankNo <= cutoff;
  if (!teamCount) return false;
  const defaultCutoff = teamCount <= 15 ? 2 : 3;
  return rankNo <= defaultCutoff;
}
