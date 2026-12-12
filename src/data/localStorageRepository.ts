import type {
  AppSetting, AvailabilityOverride, AvailabilityRow, Booking, BookingFull, BookingTicket, CreateBookingInput, CreateBookingResult,
  DashboardStats, Destination, DestinationFull, DestinationSaveInput, LookupResult, LookupStatus, Payment, Profile, Review, RoleName,
  SignUpInput, TicketCategory,
} from '../types';
import { RepoError, type VisitEgyptRepository } from './repository';
import { buildSeed, DEFAULT_SETTINGS, type SeedDb } from './seed';
import { addDays, todayISO } from '../utils/date';
import { demoHash, newBookingReference, newProviderRef, newTicketCode, normalizeTicketCode, uuid } from '../utils/ids';

/**
 * Demo Mode adapter: the whole "database" is one JSON document in localStorage, with the same
 * tables and columns as the Supabase schema. Each method is synchronous inside and wrapped in a
 * promise, which gives the same all-or-nothing behaviour as the SQL functions (load, change, save).
 */

const DB_KEY = 've_demo_db_v1';
const SESSION_KEY = 've_demo_session_v1';
const nowISO = () => new Date().toISOString();
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const dedupe = <T,>(arr: T[]) => arr;

/** The seeded account emails changed; browsers that already hold the old seed get them renamed in place. */
const RENAMED_ACCOUNTS: Record<string, string> = {
  'admin@visitegypt.demo': 'admin123@gmail.com',
  'staff@visitegypt.demo': 'stuff123@gmail.com',
  'demo@visitegypt.demo': 'customer123@gmail.com',
};
const RENAMED_NAMES: Record<string, string> = { 'Demo Admin': 'Admin', 'Demo Gate Staff': 'Gate Staff', 'Demo Customer': 'Visitor' };

/** Older seeds labelled destination info as demo content; strip that wording from stored copies. */
function cleanText(v: string): string {
  return v
    .replace(/^Demo info: /, '')
    .replace(/^معلومات تجريبية: /, '')
    .replace(/separate demo ticket/g, 'separate ticket')
    .replace(/this demo ticket/g, 'this ticket')
    .replace(/منفصلة \(تجريبية\)\./g, 'منفصلة.')
    .replace(/هذه التذكرة التجريبية/g, 'هذه التذكرة');
}
const TEXT_FIELDS = ['description_en', 'description_ar', 'history_en', 'history_ar', 'visiting_info_en', 'visiting_info_ar', 'location_en', 'location_ar'] as const;

function migrate(db: SeedDb): boolean {
  let changed = false;
  for (const u of db.auth_users) {
    const e = RENAMED_ACCOUNTS[u.email];
    if (e) { u.email = e; changed = true; }
  }
  for (const p of db.profiles) {
    const e = p.email ? RENAMED_ACCOUNTS[p.email] : undefined;
    if (e) { p.email = e; changed = true; }
    const n = p.full_name ? RENAMED_NAMES[p.full_name] : undefined;
    if (n) { p.full_name = n; changed = true; }
  }
  for (const d of db.destinations) {
    const row = d as unknown as Record<string, string | null>;
    for (const k of TEXT_FIELDS) {
      const v = row[k];
      if (typeof v !== 'string') continue;
      const c = cleanText(v);
      if (c !== v) { row[k] = c; changed = true; }
    }
  }
  return changed;
}

function load(): SeedDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const db = JSON.parse(raw) as SeedDb;
      if (migrate(db)) save(db);
      return db;
    }
  } catch { /* corrupted: reseed below */ }
  const fresh = buildSeed();
  localStorage.setItem(DB_KEY, JSON.stringify(fresh));
  return fresh;
}
function save(db: SeedDb) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

/** Runs fn against a loaded db and saves only when fn finishes without throwing (transaction). */
function tx<T>(fn: (db: SeedDb) => T): T {
  const db = load();
  const out = fn(db);
  save(db);
  return out;
}
function read<T>(fn: (db: SeedDb) => T): T {
  return fn(load());
}

const setting = <T,>(db: SeedDb, key: string): T =>
  (db.app_settings.find((s) => s.key === key)?.value ?? DEFAULT_SETTINGS[key]) as T;

function sessionId(): string | null {
  return localStorage.getItem(SESSION_KEY);
}
function me(db: SeedDb): Profile | null {
  const id = sessionId();
  return id ? db.profiles.find((p) => p.id === id) ?? null : null;
}
function requireUser(db: SeedDb): Profile {
  const u = me(db);
  if (!u) throw new RepoError('not_authenticated', 'Not authenticated');
  return u;
}
const isAdmin = (u: Profile | null) => u?.role === 'admin';
const isStaff = (u: Profile | null) => u?.role === 'admin' || u?.role === 'staff';
function requireAdmin(db: SeedDb) {
  const u = requireUser(db);
  if (!isAdmin(u)) throw new RepoError('forbidden', 'Admin only');
  return u;
}

/* ---------- housekeeping (the schema's expire_stale_records) ---------- */
function expireStale(db: SeedDb): { holds: number; unused: number } {
  const today = todayISO();
  const now = Date.now();
  let holds = 0, unused = 0;
  for (const b of db.bookings) {
    if (b.status === 'pending' && b.hold_expires_at && new Date(b.hold_expires_at).getTime() < now) {
      b.status = 'expired'; b.hold_expires_at = null; b.updated_at = nowISO();
      db.booking_tickets.filter((t) => t.booking_id === b.id && t.status === 'pending').forEach((t) => { t.status = 'expired'; t.updated_at = nowISO(); holds++; });
    }
  }
  for (const t of db.booking_tickets) {
    const b = db.bookings.find((x) => x.id === t.booking_id);
    if (b && t.status === 'confirmed' && b.visit_date < today) { t.status = 'expired'; t.updated_at = nowISO(); unused++; }
  }
  return { holds, unused };
}
/** Loads db, applies housekeeping, saves if anything changed. Called by every read that shows statuses. */
function fresh<T>(fn: (db: SeedDb) => T): T {
  return tx((db) => { expireStale(db); return fn(db); });
}

/* ---------- availability ---------- */
function capacityFor(db: SeedDb, dest: Destination, date: string): number {
  const o = db.availability_overrides.find((x) => x.destination_id === dest.id && x.visit_date === date);
  if (o?.is_closed) return 0;
  return o?.capacity ?? dest.daily_capacity;
}
function bookedFor(db: SeedDb, destId: string, date: string): number {
  const now = Date.now();
  let n = 0;
  for (const t of db.booking_tickets) {
    const b = db.bookings.find((x) => x.id === t.booking_id);
    if (!b || b.destination_id !== destId || b.visit_date !== date) continue;
    if (t.status === 'confirmed' || t.status === 'used') n++;
    else if (t.status === 'pending' && b.status === 'pending' && b.hold_expires_at && new Date(b.hold_expires_at).getTime() > now) n++;
  }
  return n;
}

/* ---------- joins ---------- */
function fullDestination(db: SeedDb, d: Destination): DestinationFull {
  const images = db.destination_images.filter((i) => i.destination_id === d.id).sort((a, b) => a.sort_order - b.sort_order);
  const prices = db.destination_prices
    .filter((p) => p.destination_id === d.id)
    .map((p) => ({ ...p, category: db.ticket_categories.find((c) => c.id === p.category_id)! }))
    .filter((p) => p.category)
    .sort((a, b) => a.category.sort_order - b.category.sort_order);
  return clone({ ...d, images, prices });
}
function fullBooking(db: SeedDb, b: Booking): BookingFull {
  return clone({
    ...b,
    destination: db.destinations.find((d) => d.id === b.destination_id)!,
    tickets: db.booking_tickets.filter((t) => t.booking_id === b.id),
    payments: db.payments.filter((p) => p.booking_id === b.id),
  });
}

/* ---------- ticket lookup / redeem ---------- */
function lookupInternal(db: SeedDb, rawCode: string): LookupResult {
  const code = normalizeTicketCode(rawCode);
  const today = todayISO();
  const enforce = setting<boolean>(db, 'enforce_visit_date');
  const t = db.booking_tickets.find((x) => x.ticket_code === code);
  if (!t) return { status: 'not_found', valid: false };
  const b = db.bookings.find((x) => x.id === t.booking_id)!;
  const d = db.destinations.find((x) => x.id === b.destination_id)!;
  let status: LookupStatus;
  if (t.status === 'used') status = 'already_used';
  else if (t.status === 'cancelled') status = 'cancelled';
  else if (t.status === 'pending') status = 'unpaid';
  else if (t.status === 'expired' || b.visit_date < today) status = 'expired';
  else if (b.visit_date > today && enforce) status = 'wrong_date';
  else status = 'valid';
  return {
    status, valid: status === 'valid', ticket_id: t.id, ticket_code: t.ticket_code, ticket_status: t.status, used_at: t.used_at,
    booking_reference: b.reference, visit_date: b.visit_date, category_code: t.category_code, category_en: t.category_name_en,
    category_ar: t.category_name_ar, destination_en: d.name_en, destination_ar: d.name_ar, customer_name: b.customer_name,
  };
}

const wait = <T,>(fn: () => T, ms = 120): Promise<T> =>
  new Promise((resolve, reject) => setTimeout(() => { try { resolve(fn()); } catch (e) { reject(e); } }, ms));

/** Wallet numbers whose last four digits match a rule are declined, so the outcome comes from what the customer enters. */
const WALLET_DECLINES: Record<string, string> = {
  '0000': 'wallet_not_registered',
  '1111': 'insufficient_balance',
  '2222': 'daily_limit',
  '3333': 'wallet_blocked',
};
function walletDecline(phone: string): string | null {
  return WALLET_DECLINES[phone.slice(-4)] ?? null;
}

export class LocalStorageRepository implements VisitEgyptRepository {
  readonly mode = 'demo' as const;

  /* ---- auth ---- */
  signUp(input: SignUpInput) {
    return wait(() => tx((db) => {
      const email = input.email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new RepoError('invalid_email', 'Invalid email address');
      if (input.password.length < 6) throw new RepoError('weak_password', 'Password must be at least 6 characters');
      if (!input.full_name.trim()) throw new RepoError('name_email_required', 'Name and email are required');
      if (db.auth_users.some((u) => u.email === email)) throw new RepoError('email_taken', 'This email is already registered');
      const id = uuid();
      const ts = nowISO();
      const p: Profile = {
        id, email, full_name: input.full_name.trim(), phone: input.phone?.trim() || null, nationality: input.nationality?.trim() || null,
        preferred_language: input.preferred_language ?? 'en', role: 'customer', created_at: ts, updated_at: ts,
      };
      db.auth_users.push({ id, email, password_hash: demoHash(input.password) });
      db.profiles.push(p);
      localStorage.setItem(SESSION_KEY, id);
      return clone(p);
    }), 250);
  }
  signIn(email: string, password: string) {
    return wait(() => read((db) => {
      const u = db.auth_users.find((x) => x.email === email.trim().toLowerCase());
      if (!u || u.password_hash !== demoHash(password)) throw new RepoError('invalid_credentials', 'Invalid email or password');
      localStorage.setItem(SESSION_KEY, u.id);
      return clone(db.profiles.find((p) => p.id === u.id)!);
    }), 250);
  }
  async signOut() { localStorage.removeItem(SESSION_KEY); }
  async getSessionProfile() { return read((db) => { const u = me(db); return u ? clone(u) : null; }); }
  updateProfile(patch: Partial<Pick<Profile, 'full_name' | 'phone' | 'nationality' | 'preferred_language'>>) {
    return wait(() => tx((db) => {
      const u = requireUser(db);
      Object.assign(u, patch, { updated_at: nowISO() }); // role can never be changed from here
      return clone(u);
    }));
  }

  /* ---- catalogue ---- */
  listDestinations(opts?: { includeInactive?: boolean }) {
    return wait(() => read((db) => db.destinations.filter((d) => opts?.includeInactive || d.is_active).map((d) => fullDestination(db, d))));
  }
  getDestination(slugOrId: string) {
    return wait(() => read((db) => {
      const d = db.destinations.find((x) => x.slug === slugOrId || x.id === slugOrId);
      return d ? fullDestination(db, d) : null;
    }));
  }
  listTicketCategories(opts?: { includeInactive?: boolean }) {
    return wait(() => read((db) => clone(db.ticket_categories.filter((c) => opts?.includeInactive || c.is_active).sort((a, b) => a.sort_order - b.sort_order))));
  }
  getAvailability(destinationId: string, from: string, to: string) {
    return wait(() => fresh((db) => {
      const d = db.destinations.find((x) => x.id === destinationId && x.is_active);
      if (!d) return [] as AvailabilityRow[];
      const rows: AvailabilityRow[] = [];
      const last = to < addDays(from, 120) ? to : addDays(from, 120);
      for (let day = from; day <= last; day = addDays(day, 1)) {
        const capacity = capacityFor(db, d, day);
        const booked = bookedFor(db, d.id, day);
        rows.push({ visit_date: day, capacity, booked, remaining: Math.max(capacity - booked, 0) });
      }
      return rows;
    }), 60);
  }
  listReviews(destinationId: string) {
    return wait(() => read((db) => db.reviews as unknown as Review[]).filter((r) => r.destination_id === destinationId && r.is_approved)
      .map((r) => ({ ...r, author: read((db) => db.profiles.find((p) => p.id === r.user_id)?.full_name ?? '') }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)));
  }
  addReview(input: { destination_id: string; rating: number; title?: string; comment?: string }) {
    return wait(() => tx((db) => {
      const u = requireUser(db);
      if (input.rating < 1 || input.rating > 5) throw new RepoError('invalid_input', 'Rating must be 1 to 5');
      const list = db.reviews as unknown as Review[];
      const existing = list.find((r) => r.destination_id === input.destination_id && r.user_id === u.id);
      const ts = nowISO();
      if (existing) {
        Object.assign(existing, { rating: input.rating, title: input.title ?? null, comment: input.comment ?? null, updated_at: ts });
        return clone(existing);
      }
      const r: Review = { id: uuid(), destination_id: input.destination_id, user_id: u.id, rating: input.rating, title: input.title ?? null, comment: input.comment ?? null, is_approved: true, created_at: ts, updated_at: ts };
      list.push(r);
      return clone(r);
    }));
  }
  getSettings() {
    return wait(() => read((db) => Object.fromEntries(db.app_settings.map((s) => [s.key, s.value]))), 20);
  }

  /* ---- booking ---- */
  createBooking(input: CreateBookingInput): Promise<CreateBookingResult> {
    return wait(() => tx((db) => {
      expireStale(db);
      const u = requireUser(db);
      if (!input.items?.length) throw new RepoError('select_tickets', 'Select at least one ticket');
      if (!input.customer_name?.trim() || !input.customer_email?.trim()) throw new RepoError('name_email_required', 'Customer name and email are required');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(input.customer_email)) throw new RepoError('invalid_email', 'Invalid email address');
      const today = todayISO();
      if (!input.visit_date || input.visit_date < today || input.visit_date > addDays(today, 365)) throw new RepoError('bad_date', 'Visit date must be within the next 365 days');
      const dest = db.destinations.find((d) => d.id === input.destination_id && d.is_active);
      if (!dest) throw new RepoError('not_found', 'Destination not found or not available');

      const holdMin = setting<number>(db, 'booking_hold_minutes');
      const maxTotal = setting<number>(db, 'max_tickets_per_booking');
      const seen = new Set<string>();
      const lines: { cat: TicketCategory; qty: number; price: number; currency: string }[] = [];
      let totalQty = 0, total = 0;
      for (const it of input.items) {
        if (!it.category_code || !Number.isInteger(it.quantity) || it.quantity < 0 || it.quantity > 999) throw new RepoError('invalid_input', 'Invalid ticket item');
        if (seen.has(it.category_code)) throw new RepoError('invalid_input', `Duplicate ticket category: ${it.category_code}`);
        seen.add(it.category_code);
        if (it.quantity === 0) continue;
        const cat = db.ticket_categories.find((c) => c.code === it.category_code && c.is_active);
        if (!cat) throw new RepoError('unknown_category', `Unknown ticket category: ${it.category_code}`);
        const price = db.destination_prices.find((p) => p.destination_id === dest.id && p.category_id === cat.id && p.is_active);
        if (!price) throw new RepoError('category_not_sold', `Ticket category ${it.category_code} is not sold for this destination`);
        lines.push({ cat, qty: it.quantity, price: price.price, currency: price.currency });
        totalQty += it.quantity;
        total += price.price * it.quantity;
      }
      if (totalQty < 1) throw new RepoError('select_tickets', 'Select at least one ticket');
      if (totalQty > maxTotal) throw new RepoError('max_tickets', `Maximum ${maxTotal} tickets per booking`, { n: maxTotal });

      const capacity = capacityFor(db, dest, input.visit_date);
      const booked = bookedFor(db, dest.id, input.visit_date);
      if (capacity === 0) throw new RepoError('closed', 'This destination is closed on the selected date');
      if (booked + totalQty > capacity) throw new RepoError('not_enough', `Not enough availability: ${Math.max(capacity - booked, 0)} tickets left for this date`, { n: Math.max(capacity - booked, 0) });

      let reference = newBookingReference();
      while (db.bookings.some((b) => b.reference === reference)) reference = newBookingReference();
      const ts = nowISO();
      const hold = new Date(Date.now() + holdMin * 60000).toISOString();
      const booking: Booking = {
        id: uuid(), reference, user_id: u.id, destination_id: dest.id, visit_date: input.visit_date, status: 'pending',
        customer_name: input.customer_name.trim(), customer_email: input.customer_email.trim().toLowerCase(),
        customer_phone: input.customer_phone?.trim() || null, customer_nationality: input.customer_nationality?.trim() || null,
        total_amount: total, currency: 'EGP', hold_expires_at: hold, created_at: ts, updated_at: ts,
      };
      db.bookings.push(booking);
      for (const l of lines) {
        for (let i = 0; i < l.qty; i++) {
          let code = newTicketCode();
          while (db.booking_tickets.some((t) => t.ticket_code === code)) code = newTicketCode();
          db.booking_tickets.push({
            id: uuid(), booking_id: booking.id, ticket_code: code, category_id: l.cat.id, category_code: l.cat.code,
            category_name_en: l.cat.name_en, category_name_ar: l.cat.name_ar, unit_price: l.price, currency: l.currency,
            status: 'pending', used_at: null, used_by: null, created_at: ts, updated_at: ts,
          });
        }
      }
      return { booking_id: booking.id, reference, status: 'pending', total_amount: total, currency: 'EGP', hold_expires_at: hold, ticket_count: totalQty } as CreateBookingResult;
    }), 300);
  }

  payBookingDemo(bookingId: string, wallet: { provider: string; phone: string }) {
    return wait(() => tx((db) => {
      expireStale(db);
      const u = requireUser(db);
      if (!setting<boolean>(db, 'demo_payments_enabled')) throw new RepoError('payments_disabled', 'Online payments are disabled');
      const b = db.bookings.find((x) => x.id === bookingId && x.user_id === u.id);
      if (!b) throw new RepoError('not_found', 'Booking not found');
      if (b.status === 'expired') throw new RepoError('hold_expired', 'The booking hold expired, please book again');
      if (b.status !== 'pending') throw new RepoError('not_payable', `Booking is ${b.status}, it cannot be paid`);
      const ts = nowISO();
      const decline = walletDecline(wallet.phone);
      if (decline) {
        const pay: Payment = {
          id: uuid(), booking_id: b.id, user_id: u.id, provider: 'demo_simulation', provider_ref: newProviderRef(), is_simulated: true,
          status: 'failed', amount: b.total_amount, currency: b.currency, failure_reason: decline, paid_at: null, created_at: ts, updated_at: ts,
        };
        db.payments.push(pay);
        return { status: 'failed' as const, payment: clone(pay), failure_code: decline };
      }
      const pay: Payment = {
        id: uuid(), booking_id: b.id, user_id: u.id, provider: 'demo_simulation', provider_ref: newProviderRef(), is_simulated: true,
        status: 'succeeded', amount: b.total_amount, currency: b.currency, failure_reason: null, paid_at: ts, created_at: ts, updated_at: ts,
      };
      db.payments.push(pay);
      b.status = 'confirmed'; b.hold_expires_at = null; b.updated_at = ts;
      db.booking_tickets.filter((t) => t.booking_id === b.id && t.status === 'pending').forEach((t) => { t.status = 'confirmed'; t.updated_at = ts; });
      return { status: 'succeeded' as const, payment: clone(pay) };
    }), 1400); // deliberate delay so the "processing" state is visible
  }

  cancelPendingBooking(bookingId: string) {
    return wait(() => tx((db) => {
      const u = requireUser(db);
      const b = db.bookings.find((x) => x.id === bookingId && x.user_id === u.id);
      if (!b) throw new RepoError('not_found', 'Booking not found');
      if (b.status !== 'pending') throw new RepoError('only_pending_cancel', 'Only unpaid bookings can be cancelled here');
      const ts = nowISO();
      b.status = 'cancelled'; b.hold_expires_at = null; b.updated_at = ts;
      db.booking_tickets.filter((t) => t.booking_id === b.id && t.status === 'pending').forEach((t) => { t.status = 'cancelled'; t.updated_at = ts; });
    }));
  }
  listMyBookings() {
    return wait(() => fresh((db) => {
      const u = requireUser(db);
      return db.bookings.filter((b) => b.user_id === u.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((b) => fullBooking(db, b));
    }));
  }
  getBooking(bookingId: string) {
    return wait(() => fresh((db) => {
      const u = requireUser(db);
      const b = db.bookings.find((x) => x.id === bookingId);
      if (!b || (b.user_id !== u.id && !isStaff(u))) return null; // RLS: own rows only
      return fullBooking(db, b);
    }));
  }

  /* ---- staff ---- */
  lookupTicket(code: string) {
    return wait(() => fresh((db) => {
      if (!isStaff(requireUser(db))) throw new RepoError('forbidden', 'Staff only');
      return lookupInternal(db, code);
    }), 150);
  }
  /** One state change decides the winner: only a 'confirmed' ticket can become 'used'. */
  redeemTicket(code: string) {
    return wait(() => tx((db) => {
      const u = requireUser(db);
      if (!isStaff(u)) throw new RepoError('forbidden', 'Staff only');
      expireStale(db);
      const info = lookupInternal(db, code);
      if (info.status === 'valid') {
        const t = db.booking_tickets.find((x) => x.id === info.ticket_id)!;
        t.status = 'used'; t.used_at = nowISO(); t.used_by = u.id; t.updated_at = nowISO();
        return { ...info, status: 'redeemed', valid: true, ticket_status: 'used', used_at: t.used_at, message: 'Ticket accepted' } as LookupResult;
      }
      return { ...info, valid: false } as LookupResult;
    }), 200);
  }

  /* ---- admin ---- */
  adminDashboardStats() {
    return wait(() => fresh((db): DashboardStats => {
      requireAdmin(db);
      const confirmedTickets = (destId: string) => db.booking_tickets.filter((t) => {
        const b = db.bookings.find((x) => x.id === t.booking_id)!;
        return b.destination_id === destId && b.status === 'confirmed';
      }).length;
      const succeeded = db.payments.filter((p) => p.status === 'succeeded');
      return {
        total_bookings: db.bookings.length,
        confirmed_bookings: db.bookings.filter((b) => b.status === 'confirmed').length,
        revenue_confirmed: succeeded.reduce((s, p) => s + p.amount, 0),
        revenue_demo_simulated: succeeded.filter((p) => p.is_simulated).reduce((s, p) => s + p.amount, 0),
        total_customers: db.profiles.filter((p) => p.role === 'customer').length,
        tickets_used: db.booking_tickets.filter((t) => t.status === 'used').length,
        popular_destinations: db.destinations.map((d) => ({ id: d.id, name_en: d.name_en, name_ar: d.name_ar, tickets: confirmedTickets(d.id) }))
          .sort((a, b) => b.tickets - a.tickets || a.name_en.localeCompare(b.name_en)).slice(0, 5),
        recent_bookings: [...db.bookings].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10).map((b) => ({
          id: b.id, reference: b.reference, status: b.status, total_amount: b.total_amount, currency: b.currency, visit_date: b.visit_date,
          customer_name: b.customer_name, created_at: b.created_at, destination_en: db.destinations.find((d) => d.id === b.destination_id)?.name_en ?? '',
        })),
      };
    }));
  }
  adminListBookings() {
    return wait(() => fresh((db) => { requireAdmin(db); return [...db.bookings].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((b) => fullBooking(db, b)); }));
  }
  adminCancelBooking(bookingId: string) {
    return wait(() => tx((db) => {
      requireAdmin(db);
      const b = db.bookings.find((x) => x.id === bookingId);
      if (!b) throw new RepoError('not_found', 'Booking not found');
      const ts = nowISO();
      b.status = 'cancelled'; b.hold_expires_at = null; b.updated_at = ts;
      // used tickets stay used (terminal state); everything else is cancelled
      db.booking_tickets.filter((t) => t.booking_id === b.id && (t.status === 'pending' || t.status === 'confirmed')).forEach((t) => { t.status = 'cancelled'; t.updated_at = ts; });
    }));
  }
  adminListProfiles() {
    return wait(() => read((db) => { requireAdmin(db); return clone(db.profiles); }));
  }
  adminSetUserRole(userId: string, role: RoleName) {
    return wait(() => tx((db) => {
      const u = requireAdmin(db);
      if (u.id === userId) throw new RepoError('cannot_change_own_role', 'You cannot change your own role');
      const p = db.profiles.find((x) => x.id === userId);
      if (!p) throw new RepoError('not_found', 'User not found');
      p.role = role; p.updated_at = nowISO();
    }));
  }
  adminSaveDestination(input: DestinationSaveInput) {
    return wait(() => tx((db) => {
      requireAdmin(db);
      const ts = nowISO();
      const slug = input.destination.slug.trim().toLowerCase();
      if (!/^[a-z0-9-]+$/.test(slug)) throw new RepoError('invalid_input', 'Slug may contain only a-z, 0-9 and dashes');
      if (db.destinations.some((d) => d.slug === slug && d.id !== input.destination.id)) throw new RepoError('duplicate_slug', 'Slug already in use');
      let dest = input.destination.id ? db.destinations.find((d) => d.id === input.destination.id) : undefined;
      if (dest) {
        Object.assign(dest, input.destination, { slug, updated_at: ts });
      } else {
        dest = {
          governorate_en: '', governorate_ar: '', name_en: '', name_ar: '', description_en: '', description_ar: '', history_en: null, history_ar: null,
          category: 'archaeological_site', latitude: null, longitude: null, location_en: null, location_ar: null, visiting_info_en: null, visiting_info_ar: null,
          cover_image_url: null, daily_capacity: 1000, is_featured: false, is_active: true, is_demo_data: true,
          ...input.destination, id: uuid(), slug, created_at: ts, updated_at: ts,
        } as Destination;
        db.destinations.push(dest);
      }
      const destId = dest.id;
      // images: replace the gallery
      db.destination_images = db.destination_images.filter((i) => i.destination_id !== destId);
      input.images.filter((i) => i.image_url.trim()).forEach((i, idx) => {
        db.destination_images.push({
          id: uuid(), destination_id: destId, image_url: i.image_url.trim(), alt_en: i.alt_en ?? dest!.name_en, alt_ar: i.alt_ar ?? dest!.name_ar,
          credit: null, sort_order: idx, is_cover: idx === 0, created_at: ts,
        });
      });
      dest.cover_image_url = db.destination_images.find((i) => i.destination_id === destId && i.is_cover)?.image_url ?? null;
      // prices: upsert per (destination, category)
      for (const p of input.prices) {
        if (!(p.price >= 0)) throw new RepoError('invalid_input', 'Price must be 0 or more');
        const ex = db.destination_prices.find((x) => x.destination_id === destId && x.category_id === p.category_id);
        if (ex) { ex.price = p.price; ex.is_active = p.is_active; ex.updated_at = ts; }
        else db.destination_prices.push({ id: uuid(), destination_id: destId, category_id: p.category_id, price: p.price, currency: 'EGP', is_demo_price: true, is_active: p.is_active, created_at: ts, updated_at: ts });
      }
      return fullDestination(db, dest);
    }), 200);
  }
  adminSetDestinationActive(id: string, active: boolean) {
    return wait(() => tx((db) => { requireAdmin(db); const d = db.destinations.find((x) => x.id === id); if (d) { d.is_active = active; d.updated_at = nowISO(); } }));
  }
  adminDeleteDestination(id: string) {
    return wait(() => tx((db) => {
      requireAdmin(db);
      if (db.bookings.some((b) => b.destination_id === id)) throw new RepoError('invalid_input', 'This destination has bookings. Deactivate it instead of deleting.');
      db.destinations = db.destinations.filter((d) => d.id !== id);
      db.destination_images = db.destination_images.filter((i) => i.destination_id !== id);
      db.destination_prices = db.destination_prices.filter((p) => p.destination_id !== id);
      db.availability_overrides = db.availability_overrides.filter((o) => o.destination_id !== id);
    }));
  }
  adminSaveTicketCategory(cat: Partial<TicketCategory> & { code: string; name_en: string; name_ar: string }) {
    return wait(() => tx((db) => {
      requireAdmin(db);
      if (!/^[a-z_]+$/.test(cat.code)) throw new RepoError('invalid_input', 'Code may contain only a-z and underscores');
      const ts = nowISO();
      const ex = cat.id ? db.ticket_categories.find((c) => c.id === cat.id) : undefined;
      if (db.ticket_categories.some((c) => c.code === cat.code && c.id !== ex?.id)) throw new RepoError('invalid_input', 'Code already in use');
      if (ex) { Object.assign(ex, cat, { updated_at: ts }); return clone(ex); }
      const c = {
        description_en: null, description_ar: null, sort_order: db.ticket_categories.length + 1, is_active: true,
        ...cat, id: uuid(), created_at: ts, updated_at: ts,
      } as TicketCategory;
      db.ticket_categories.push(c);
      return clone(c);
    }));
  }
  adminListOverrides(destinationId: string) {
    return wait(() => read((db) => { requireAdmin(db); return clone(db.availability_overrides.filter((o) => o.destination_id === destinationId).sort((a, b) => a.visit_date.localeCompare(b.visit_date))); }));
  }
  adminSetOverride(o: { destination_id: string; visit_date: string; capacity: number | null; is_closed: boolean; note?: string }) {
    return wait(() => tx((db) => {
      requireAdmin(db);
      const ex = db.availability_overrides.find((x) => x.destination_id === o.destination_id && x.visit_date === o.visit_date);
      if (ex) Object.assign(ex, { capacity: o.capacity, is_closed: o.is_closed, note: o.note ?? null });
      else db.availability_overrides.push({ id: uuid(), destination_id: o.destination_id, visit_date: o.visit_date, capacity: o.capacity, is_closed: o.is_closed, note: o.note ?? null, created_at: nowISO() } as AvailabilityOverride);
    }));
  }
  adminDeleteOverride(id: string) {
    return wait(() => tx((db) => { requireAdmin(db); db.availability_overrides = db.availability_overrides.filter((o) => o.id !== id); }));
  }
  adminSetSetting(key: string, value: unknown) {
    return wait(() => tx((db) => {
      requireAdmin(db);
      const ex = db.app_settings.find((s) => s.key === key);
      if (ex) { ex.value = value; ex.updated_at = nowISO(); } else db.app_settings.push({ key, value, updated_at: nowISO() });
      return clone(db.app_settings) as AppSetting[];
    }));
  }
  adminExpireStaleRecords() {
    return wait(() => tx((db) => { requireAdmin(db); const r = expireStale(db); return { expired_hold_tickets: r.holds, expired_unused_tickets: r.unused }; }));
  }
  async resetDemoData() {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESSION_KEY);
    load();
  }
}
void dedupe;
