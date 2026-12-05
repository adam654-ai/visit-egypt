const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // same alphabet as the SQL generate_booking_reference()

function randomBytes(n: number): Uint8Array {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}
export const uuid = (): string => crypto.randomUUID();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

/** Booking reference, e.g. VE-7K3M9QXA. */
export function newBookingReference(): string {
  return 'VE-' + Array.from(randomBytes(8), (b) => REF_ALPHABET[b % 32]).join('');
}
/** 48 hex chars = 192 bits. The only value placed inside a QR code. */
export function newTicketCode(): string {
  return hex(randomBytes(24));
}
export function newProviderRef(): string {
  return 'DEMO-' + hex(randomBytes(6)).toUpperCase();
}
/** Accepts raw QR text or a pasted id, tolerating the optional "VE:" / "visitegypt:" prefix like lookup_ticket(). */
export function normalizeTicketCode(raw: string): string {
  return raw.trim().replace(/^(VE:|visitegypt:)/i, '').trim().toLowerCase();
}
/** Demo-only password hash. Supabase Auth replaces this entirely. */
export function demoHash(pw: string): string {
  let h = 2166136261;
  const s = 've-demo-salt:' + pw;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}
