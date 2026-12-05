/**
 * Row types mirror the Supabase/PostgreSQL schema table for table, column for column
 * (snake_case on purpose). The localStorage demo adapter and a future Supabase adapter
 * both return exactly these shapes, so swapping is mechanical.
 */

export type RoleName = 'customer' | 'staff' | 'admin';
export type DestinationCategory = 'archaeological_site' | 'museum' | 'temple' | 'historical_landmark' | 'cultural';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired';
export type TicketStatus = 'pending' | 'confirmed' | 'used' | 'cancelled' | 'expired';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded';
export type PaymentProvider = 'demo_simulation' | 'stripe_sandbox' | 'paymob_sandbox' | 'other_sandbox';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  nationality: string | null;
  preferred_language: string;
  role: RoleName;
  created_at: string;
  updated_at: string;
}

export interface AppSetting { key: string; value: unknown; updated_at: string }

export interface Destination {
  id: string;
  slug: string;
  name_en: string; name_ar: string;
  description_en: string; description_ar: string;
  history_en: string | null; history_ar: string | null;
  governorate_en: string; governorate_ar: string;
  category: DestinationCategory;
  latitude: number | null; longitude: number | null;
  location_en: string | null; location_ar: string | null;
  visiting_info_en: string | null; visiting_info_ar: string | null;
  cover_image_url: string | null;
  daily_capacity: number;
  is_featured: boolean;
  is_active: boolean;
  is_demo_data: boolean;
  created_at: string;
  updated_at: string;
  [extra: string]: unknown; // additional language columns (e.g. name_fr) are read via loc()
}

export interface DestinationImage {
  id: string; destination_id: string; image_url: string;
  alt_en: string | null; alt_ar: string | null; credit: string | null;
  sort_order: number; is_cover: boolean; created_at: string;
}

export interface TicketCategory {
  id: string; code: string;
  name_en: string; name_ar: string;
  description_en: string | null; description_ar: string | null;
  sort_order: number; is_active: boolean;
  created_at: string; updated_at: string;
  [extra: string]: unknown;
}

export interface DestinationPrice {
  id: string; destination_id: string; category_id: string;
  price: number; currency: string; is_demo_price: boolean; is_active: boolean;
  created_at: string; updated_at: string;
}

export interface AvailabilityOverride {
  id: string; destination_id: string; visit_date: string;
  capacity: number | null; is_closed: boolean; note: string | null; created_at: string;
}

export interface Booking {
  id: string;
  reference: string;
  user_id: string;
  destination_id: string;
  visit_date: string;
  status: BookingStatus;
  customer_name: string; customer_email: string; customer_phone: string | null; customer_nationality: string | null;
  total_amount: number;
  currency: string;
  hold_expires_at: string | null;
  created_at: string; updated_at: string;
}

export interface BookingTicket {
  id: string;
  booking_id: string;
  ticket_code: string; // 48 hex chars; the only value inside the QR
  category_id: string;
  category_code: string; category_name_en: string; category_name_ar: string; // snapshots
  unit_price: number; // snapshot
  currency: string;
  status: TicketStatus;
  used_at: string | null;
  used_by: string | null;
  created_at: string; updated_at: string;
}

export interface Payment {
  id: string; booking_id: string; user_id: string;
  provider: PaymentProvider; provider_ref: string | null; is_simulated: boolean;
  status: PaymentStatus; amount: number; currency: string;
  failure_reason: string | null; paid_at: string | null;
  created_at: string; updated_at: string;
}

export interface Review {
  id: string; destination_id: string; user_id: string;
  rating: number; title: string | null; comment: string | null; is_approved: boolean;
  created_at: string; updated_at: string;
}

/* ---------- joined read models (what Supabase returns with select(...)) ---------- */
export interface PriceWithCategory extends DestinationPrice { category: TicketCategory }
export interface DestinationFull extends Destination {
  images: DestinationImage[];
  prices: PriceWithCategory[];
}
export interface BookingFull extends Booking {
  destination: Destination;
  tickets: BookingTicket[];
  payments: Payment[];
}

/* ---------- RPC shapes ---------- */
export interface CreateBookingInput {
  destination_id: string;
  visit_date: string;
  items: { category_code: string; quantity: number }[]; // never a price: the server decides
  customer_name: string; customer_email: string; customer_phone?: string; customer_nationality?: string;
}
export interface CreateBookingResult {
  booking_id: string; reference: string; status: BookingStatus;
  total_amount: number; currency: string; hold_expires_at: string; ticket_count: number;
}
export interface AvailabilityRow { visit_date: string; capacity: number; booked: number; remaining: number }

export type LookupStatus = 'valid' | 'redeemed' | 'already_used' | 'expired' | 'cancelled' | 'unpaid' | 'wrong_date' | 'not_found';
export interface LookupResult {
  status: LookupStatus; valid: boolean; message?: string;
  ticket_id?: string; ticket_code?: string; ticket_status?: TicketStatus; used_at?: string | null;
  booking_reference?: string; visit_date?: string;
  category_code?: string; category_en?: string; category_ar?: string;
  destination_en?: string; destination_ar?: string; customer_name?: string;
}

export interface DashboardStats {
  total_bookings: number; confirmed_bookings: number;
  revenue_confirmed: number; revenue_demo_simulated: number;
  total_customers: number; tickets_used: number;
  popular_destinations: { id: string; name_en: string; name_ar: string; tickets: number }[];
  recent_bookings: { id: string; reference: string; status: BookingStatus; total_amount: number; currency: string; visit_date: string; customer_name: string; created_at: string; destination_en: string }[];
}

export interface SignUpInput { email: string; password: string; full_name: string; phone?: string; nationality?: string; preferred_language?: string }

/** Admin form payload for destinations. */
export interface DestinationSaveInput {
  destination: Partial<Destination> & { slug: string };
  images: { image_url: string; alt_en?: string; alt_ar?: string }[];
  prices: { category_id: string; price: number; is_active: boolean }[];
}
export type PaymentScenario = 'success' | 'failure';
