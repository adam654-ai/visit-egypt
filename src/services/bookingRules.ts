import type { BookingFull, BookingTicket, DestinationFull, TicketStatus } from '../types';
import { todayISO } from '../utils/date';

/** Client-side helpers for DISPLAY only. The repository recomputes every price and rule on its side. */

export function activePrices(dest: DestinationFull) {
  return dest.prices.filter((p) => p.is_active && p.category.is_active);
}
export function previewTotal(dest: DestinationFull, qty: Record<string, number>): { total: number; count: number } {
  let total = 0, count = 0;
  for (const p of activePrices(dest)) {
    const q = qty[p.category.code] ?? 0;
    total += q * p.price;
    count += q;
  }
  return { total, count };
}
export function ticketStatus(t: BookingTicket, visitDate: string): TicketStatus {
  if (t.status === 'confirmed' && visitDate < todayISO()) return 'expired';
  return t.status;
}
export function bookingDisplayStatus(b: BookingFull): TicketStatus {
  if (b.status === 'cancelled') return 'cancelled';
  if (b.status === 'expired') return 'expired';
  if (b.status === 'pending') return 'pending';
  const live = b.tickets.filter((t) => t.status !== 'cancelled');
  if (live.length && live.every((t) => t.status === 'used')) return 'used';
  if (b.visit_date < todayISO() && live.some((t) => t.status !== 'used')) return 'expired';
  return 'confirmed';
}
export function isUpcoming(b: BookingFull): boolean {
  return (b.status === 'pending' || b.status === 'confirmed') && b.visit_date >= todayISO() && bookingDisplayStatus(b) !== 'used';
}
export const TICKET_STATUS_STYLES: Record<TicketStatus, string> = {
  pending: 'border-warn/40 text-warn bg-warn/10',
  confirmed: 'border-ok/40 text-ok bg-ok/10',
  used: 'border-mute/40 text-mute bg-mute/10',
  cancelled: 'border-bad/40 text-bad bg-bad/10',
  expired: 'border-mute/40 text-mute bg-mute/10',
};
