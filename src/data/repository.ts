import type {
  AppSetting, AvailabilityOverride, AvailabilityRow, BookingFull, CreateBookingInput, CreateBookingResult, DashboardStats,
  DestinationFull, DestinationSaveInput, LookupResult, Payment, Profile, Review, RoleName, SignUpInput, TicketCategory,
} from '../types';

/** Machine-readable error. The UI maps `code` to a translated message; `message` is the English fallback. */
export type RepoErrorCode =
  | 'not_authenticated' | 'forbidden' | 'not_found' | 'invalid_input' | 'invalid_credentials' | 'email_taken' | 'weak_password'
  | 'select_tickets' | 'max_tickets' | 'invalid_email' | 'name_email_required' | 'bad_date' | 'closed' | 'not_enough'
  | 'unknown_category' | 'category_not_sold' | 'not_payable' | 'hold_expired' | 'payments_disabled' | 'only_pending_cancel'
  | 'duplicate_slug' | 'cannot_change_own_role';

export class RepoError extends Error {
  code: RepoErrorCode;
  params?: Record<string, string | number>;
  constructor(code: RepoErrorCode, message: string, params?: Record<string, string | number>) {
    super(message);
    this.code = code;
    this.params = params;
  }
}

/**
 * The ONLY thing UI code and services talk to. Method names follow the SQL functions in the
 * Supabase schema (create_booking, pay_booking_demo, cancel_pending_booking, lookup_ticket,
 * redeem_ticket, get_availability, admin_dashboard_stats ...). A Supabase adapter implements the
 * same interface with supabase.from(...) / supabase.rpc(...); no UI code changes.
 */
export interface VisitEgyptRepository {
  readonly mode: 'demo' | 'supabase';

  /* auth (Supabase Auth + profiles) */
  signUp(input: SignUpInput): Promise<Profile>;
  signIn(email: string, password: string): Promise<Profile>;
  signOut(): Promise<void>;
  getSessionProfile(): Promise<Profile | null>;
  updateProfile(patch: Partial<Pick<Profile, 'full_name' | 'phone' | 'nationality' | 'preferred_language'>>): Promise<Profile>;

  /* public catalogue */
  listDestinations(opts?: { includeInactive?: boolean }): Promise<DestinationFull[]>;
  getDestination(slugOrId: string): Promise<DestinationFull | null>;
  listTicketCategories(opts?: { includeInactive?: boolean }): Promise<TicketCategory[]>;
  getAvailability(destinationId: string, from: string, to: string): Promise<AvailabilityRow[]>;
  listReviews(destinationId: string): Promise<(Review & { author: string })[]>;
  addReview(input: { destination_id: string; rating: number; title?: string; comment?: string }): Promise<Review>;
  getSettings(): Promise<Record<string, unknown>>;

  /* customer bookings */
  createBooking(input: CreateBookingInput): Promise<CreateBookingResult>;
  /** Wallet payment. In Supabase: pay_booking_demo() for success; declines come from a provider webhook later. */
  payBookingDemo(bookingId: string, wallet: { provider: string; phone: string }): Promise<{ status: 'succeeded' | 'failed'; payment: Payment; failure_code?: string }>;
  cancelPendingBooking(bookingId: string): Promise<void>;
  listMyBookings(): Promise<BookingFull[]>;
  getBooking(bookingId: string): Promise<BookingFull | null>;

  /* gate staff */
  lookupTicket(code: string): Promise<LookupResult>;
  redeemTicket(code: string): Promise<LookupResult>;

  /* admin */
  adminDashboardStats(): Promise<DashboardStats>;
  adminListBookings(): Promise<BookingFull[]>;
  adminCancelBooking(bookingId: string): Promise<void>;
  adminListProfiles(): Promise<Profile[]>;
  adminSetUserRole(userId: string, role: RoleName): Promise<void>;
  adminSaveDestination(input: DestinationSaveInput): Promise<DestinationFull>;
  adminSetDestinationActive(id: string, active: boolean): Promise<void>;
  adminDeleteDestination(id: string): Promise<void>;
  adminSaveTicketCategory(cat: Partial<TicketCategory> & { code: string; name_en: string; name_ar: string }): Promise<TicketCategory>;
  adminListOverrides(destinationId: string): Promise<AvailabilityOverride[]>;
  adminSetOverride(o: { destination_id: string; visit_date: string; capacity: number | null; is_closed: boolean; note?: string }): Promise<void>;
  adminDeleteOverride(id: string): Promise<void>;
  adminSetSetting(key: string, value: unknown): Promise<AppSetting[]>;
  adminExpireStaleRecords(): Promise<{ expired_hold_tickets: number; expired_unused_tickets: number }>;
  /** Demo only. A Supabase adapter throws. */
  resetDemoData(): Promise<void>;
}
