# Visit Egypt (Demo Mode MVP)

Premium Egyptian tourism and ticket booking. React + TypeScript + Tailwind + React Router.
Demo Mode stores everything in localStorage. No real payments, no real bookings.

## Run
    npm install
    npm run dev        # http://localhost:5173
    npm run build      # type-check + production build

## Demo accounts (also one-tap buttons on the sign-in page)
- Customer: demo@visitegypt.demo / Demo@123
- Gate staff: staff@visitegypt.demo / Staff@123
- Admin: admin@visitegypt.demo / Admin@123
Or register a new customer. Admin > Settings > Reset demo data restores the seed.

## Architecture
- `src/types`: row types that mirror the Supabase schema (same tables, same columns).
- `src/data/repository.ts`: the interface the UI uses (methods named after the SQL functions).
- `src/data/localStorageRepository.ts`: Demo Mode adapter (same rules as the SQL: price snapshot, capacity, 15 min hold, one-time redeem, terminal ticket states).
- `src/data/seed.ts` + `seed.json`: 10 destinations, 4 ticket types, prices, images (generated from the Supabase seed SQL).
- `src/data/index.ts`: the one line that chooses the backend. Add `supabaseRepository.ts` and switch here.
- `src/services`: display helpers only. Prices and rules are decided by the repository.
- `src/i18n` + `src/config/languages.ts`: all strings. Add a language = new locale file + one registry line.
- `src/config/theme.json`: colour tokens (read by tailwind.config.js).
- `src/pages`, `src/components`: UI only, no seed data.

## Going to Supabase
Run the schema SQL, create `SupabaseRepository implements VisitEgyptRepository` (supabase.from(...) / supabase.rpc('create_booking' ...)),
and switch it on in `src/data/index.ts`. UI code does not change. Notes:
- Failed payment simulation has no SQL equivalent (the schema only has pay_booking_demo for success). Use a provider sandbox webhook later.
- `enforce_visit_date` is a demo-only setting. The SQL redeem_ticket always requires visit date = today (Cairo).
- A third language needs `name_xx` style columns in the DB (or a translations table) plus a locale file here.
