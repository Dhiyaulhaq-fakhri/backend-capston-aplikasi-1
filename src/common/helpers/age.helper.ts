import { LivestockType } from '../../livestock/entities/livestock.entity.js';

export interface AgeResult {
  years: number;
  months: number;
}

export function calculateCurrentAge(
  ageYear: number | null,
  ageMonth: number | null,
  ageUpdatedAt: Date | null,
): AgeResult | null {
  if (ageYear == null && ageMonth == null) return null;

  const baseYear = ageYear ?? 0;
  const baseMonth = ageMonth ?? 0;
  const updatedAt = ageUpdatedAt ?? new Date();

  const now = new Date();
  const monthDiff =
    (now.getFullYear() - updatedAt.getFullYear()) * 12 +
    (now.getMonth() - updatedAt.getMonth());

  const totalMonths = baseYear * 12 + baseMonth + Math.max(0, monthDiff);

  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
  };
}

export function isAgeEnoughForQurban(
  type: LivestockType,
  age: AgeResult | null,
): boolean {
  if (!age) return false;

  const totalMonths = age.years * 12 + age.months;

  switch (type) {
    case LivestockType.SAPI:
    case LivestockType.KERBAU:
      return totalMonths >= 24; // 2 tahun
    case LivestockType.KAMBING:
      return totalMonths >= 12; // 1 tahun
    case LivestockType.DOMBA:
      return totalMonths >= 6; // 6 bulan (atau 12, sesuaikan)
    default:
      return false;
  }
}