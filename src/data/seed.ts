import seedJson from './seed.json';
import type {
  AvailabilityOverride, Booking, BookingTicket, Destination, DestinationImage, DestinationPrice, Payment, Profile, TicketCategory,
} from '../types';
import { newBookingReference, newProviderRef, newTicketCode, uuid } from '../utils/ids';
import { addDays, todayISO } from '../utils/date';

/**
 * Demo seed. The 10 destinations, 4 ticket categories, prices and images are generated from the
 * Supabase seed SQL (src/data/seed.json), so demo and database data are identical.
 * ALL PRICES ARE DEMO PRICES, not official tariffs.
 */

const NOW = '2026-12-01T00:00:00.000Z';

export const ACCOUNT_EMAILS = {
  admin: 'admin123@gmail.com',
  staff: 'stuff123@gmail.com',
  customer: 'customer123@gmail.com',
};

/** Password hashes for the seeded accounts, precomputed so the plain passwords are never
 * part of the built site. */
export const ACCOUNT_PASSWORD_HASHES: Record<keyof typeof ACCOUNT_EMAILS, string> = {
  admin: 'ef2d28ae',
  staff: '891a382f',
  customer: 'dc1997e4',
};

export const DEFAULT_SETTINGS: Record<string, unknown> = {
  demo_payments_enabled: true,
  booking_hold_minutes: 15,
  max_tickets_per_booking: 30,
  // demo-only key (not in the SQL schema): validation normally requires visit_date = today
  enforce_visit_date: false,
  currency: 'EGP',
};

export interface SeedDb {
  profiles: Profile[];
  auth_users: { id: string; email: string; password_hash: string }[];
  app_settings: { key: string; value: unknown; updated_at: string }[];
  destinations: Destination[];
  destination_images: DestinationImage[];
  ticket_categories: TicketCategory[];
  destination_prices: DestinationPrice[];
  availability_overrides: AvailabilityOverride[];
  bookings: Booking[];
  booking_tickets: BookingTicket[];
  payments: Payment[];
  reviews: never[];
}

function profile(id: string, email: string, name: string, role: Profile['role'], phone: string): Profile {
  return { id, email, full_name: name, phone, nationality: 'Egypt', preferred_language: 'en', role, created_at: NOW, updated_at: NOW };
}

export function buildSeed(): SeedDb {
  const destinations = (seedJson.destinations as unknown as Destination[]).map((d) => ({ ...d, created_at: NOW, updated_at: NOW }));
  const categories = (seedJson.ticket_categories as unknown as TicketCategory[]).map((c) => ({ ...c, created_at: NOW, updated_at: NOW }));
  const prices = (seedJson.destination_prices as unknown as DestinationPrice[]).map((p) => ({ ...p, created_at: NOW, updated_at: NOW }));
  const images = (seedJson.destination_images as unknown as DestinationImage[]).map((i) => ({ ...i, created_at: NOW }));

  const profiles = [
    profile('00000000-0000-4000-8000-0000000000a1', ACCOUNT_EMAILS.admin, 'Admin', 'admin', '+20 100 000 0001'),
    profile('00000000-0000-4000-8000-0000000000b1', ACCOUNT_EMAILS.staff, 'Gate Staff', 'staff', '+20 100 000 0003'),
    profile('00000000-0000-4000-8000-0000000000c1', ACCOUNT_EMAILS.customer, 'Visitor', 'customer', '+20 100 000 0002'),
  ];
  const auth_users = profiles.map((p) => ({
    id: p.id, email: p.email!, password_hash: ACCOUNT_PASSWORD_HASHES[p.role as keyof typeof ACCOUNT_PASSWORD_HASHES],
  }));
  const customer = profiles[2];
  const today = todayISO();

  const bookings: Booking[] = [];
  const tickets: BookingTicket[] = [];
  const payments: Payment[] = [];
  const plans = [
    { slug: 'giza-pyramids', offset: 5, qty: { egyptian_adult: 2, child: 1 }, kind: 'confirmed' },
    { slug: 'karnak-temple', offset: -10, qty: { foreign_adult: 1 }, kind: 'used' },
    { slug: 'egyptian-museum-tahrir', offset: 8, qty: { student: 2 }, kind: 'cancelled' },
  ] as const;
  plans.forEach((pl, i) => {
    const dest = destinations.find((d) => d.slug === pl.slug)!;
    const bid = uuid();
    const created = new Date(Date.now() - (i + 1) * 86400000).toISOString();
    let total = 0;
    Object.entries(pl.qty).forEach(([code, q]) => {
      const cat = categories.find((c) => c.code === code)!;
      const price = prices.find((p) => p.destination_id === dest.id && p.category_id === cat.id)!.price;
      for (let k = 0; k < q; k++) {
        total += price;
        tickets.push({
          id: uuid(),
          booking_id: bid, ticket_code: newTicketCode(), category_id: cat.id, category_code: cat.code,
          category_name_en: cat.name_en, category_name_ar: cat.name_ar, unit_price: price, currency: 'EGP',
          status: pl.kind === 'cancelled' ? 'cancelled' : pl.kind === 'used' ? 'used' : 'confirmed',
          used_at: pl.kind === 'used' ? created : null, used_by: pl.kind === 'used' ? profiles[1].id : null, created_at: created, updated_at: created,
        });
      }
    });
    bookings.push({
      id: bid, reference: newBookingReference(), user_id: customer.id, destination_id: dest.id, visit_date: addDays(today, pl.offset),
      status: pl.kind === 'cancelled' ? 'cancelled' : 'confirmed', customer_name: customer.full_name!, customer_email: customer.email!,
      customer_phone: customer.phone, customer_nationality: 'Egypt', total_amount: total, currency: 'EGP', hold_expires_at: null,
      created_at: created, updated_at: created,
    });
    if (pl.kind !== 'cancelled') {
      payments.push({
        id: uuid(), booking_id: bid, user_id: customer.id, provider: 'demo_simulation',
        provider_ref: newProviderRef(), is_simulated: true, status: 'succeeded', amount: total, currency: 'EGP', failure_reason: null,
        paid_at: created, created_at: created, updated_at: created,
      });
    }
  });

  const giza = destinations.find((d) => d.slug === 'giza-pyramids')!;
  const karnak = destinations.find((d) => d.slug === 'karnak-temple')!;
  const availability_overrides: AvailabilityOverride[] = [
    { id: '00000000-0000-4000-8000-0000000000a0', destination_id: giza.id, visit_date: addDays(today, 3), capacity: null, is_closed: true, note: 'Maintenance day', created_at: NOW },
    { id: '00000000-0000-4000-8000-0000000000a2', destination_id: karnak.id, visit_date: addDays(today, 2), capacity: 6, is_closed: false, note: 'Limited capacity', created_at: NOW },
  ];

  return {
    profiles, auth_users,
    app_settings: Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value, updated_at: NOW })),
    destinations, destination_images: images, ticket_categories: categories, destination_prices: prices,
    availability_overrides, bookings, booking_tickets: tickets, payments, reviews: [],
  };
}
