import { addDays, subDays, isAfter } from 'date-fns';

export interface DeliveryRuleOptions {
  defaultDays: number;          // default 10 hari
  idulAdhaCutoffDays: number;   // H-3 (3 hari sebelum Idul Adha)
  idulAdhaDate?: Date | null;   // tanggal Idul Adha (dari database)
}

export function calculateScheduledDeliveryDate(
  orderDate: Date,
  options: DeliveryRuleOptions,
): Date {
  const normalDeadline = addDays(orderDate, options.defaultDays);

  if (!options.idulAdhaDate) {
    return normalDeadline;
  }

  const idulAdhaDeadline = subDays(options.idulAdhaDate, options.idulAdhaCutoffDays);

  // Ambil yang lebih awal
  return isAfter(normalDeadline, idulAdhaDeadline)
    ? idulAdhaDeadline
    : normalDeadline;
}