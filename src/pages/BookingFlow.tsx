import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { useAuth } from '../context/AuthContext';
import { EmptyState, ErrorState, Notice, Spinner } from '../components/States';
import { activePrices, previewTotal } from '../services/bookingRules';
import { addDays, todayISO } from '../utils/date';
import { DATE_PICKER_DAYS, LOW_AVAILABILITY_THRESHOLD } from '../config/app';

type Step = 1 | 2 | 3;

export default function BookingFlow() {
  const { slug = '' } = useParams();
  const { t, l, money, date, num } = useI18n();
  const { profile } = useAuth();
  const errText = useErrorText();
  const nav = useNavigate();
  const dest = useAsync(() => repo.getDestination(slug), [slug]);
  const settings = useAsync(() => repo.getSettings(), []);
  const avail = useAsync(async () => (dest.data ? repo.getAvailability(dest.data.id, todayISO(), addDays(todayISO(), DATE_PICKER_DAYS - 1)) : []), [dest.data?.id]);

  const [step, setStep] = useState<Step>(1);
  const [visitDate, setVisitDate] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [cust, setCust] = useState({ name: '', email: '', phone: '', nationality: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (profile) setCust((c) => ({ name: c.name || profile.full_name || '', email: c.email || profile.email || '', phone: c.phone || profile.phone || '', nationality: c.nationality || profile.nationality || '' }));
  }, [profile]);

  const maxTickets = Number(settings.data?.max_tickets_per_booking ?? 30);
  const selected = useMemo(() => avail.data?.find((a) => a.visit_date === visitDate), [avail.data, visitDate]);

  if (dest.loading) return <Spinner />;
  if (dest.error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorState message={errText(dest.error)} onRetry={dest.reload} /></div>;
  const d = dest.data;
  if (!d || !d.is_active) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState title={t('dest.notFound')} action={<Link className="btn-gold" to="/explore">{t('nav.explore')}</Link>} /></div>;

  const prices = activePrices(d);
  const { total, count } = previewTotal(d, qty);
  const overCapacity = selected ? count > selected.remaining : false;
  const step1Ok = !!visitDate && count > 0 && count <= maxTickets && !overCapacity;
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cust.email);
  const step2Ok = cust.name.trim().length > 1 && emailOk;

  const setQ = (code: string, n: number) => setQty((q) => ({ ...q, [code]: Math.max(0, Math.min(maxTickets, n)) }));

  async function submit() {
    if (!d) return;
    setBusy(true); setErr('');
    try {
      const res = await repo.createBooking({
        destination_id: d.id, visit_date: visitDate,
        items: prices.map((p) => ({ category_code: p.category.code, quantity: qty[p.category.code] ?? 0 })),
        customer_name: cust.name, customer_email: cust.email, customer_phone: cust.phone, customer_nationality: cust.nationality,
      });
      nav(`/checkout/${res.booking_id}`, { replace: true });
    } catch (e) { setErr(errText(e)); avail.reload(); setBusy(false); }
  }

  const steps = [t('book.step1'), t('book.step2'), t('book.step3')];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link to={`/destinations/${d.slug}`} className="text-sm text-mute hover:text-gold">← {l(d, 'name')}</Link>
      <h1 className="mt-2 font-display text-3xl">{t('book.title', { name: l(d, 'name') })}</h1>

      <ol className="my-6 flex gap-2 text-xs sm:text-sm" aria-label="steps">
        {steps.map((s, i) => (
          <li key={s} className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-2 ${step === i + 1 ? 'border-gold text-gold' : step > i + 1 ? 'border-ok/40 text-ok' : 'border-line text-mute'}`}>
            <span className="font-display text-lg">{step > i + 1 ? '✓' : i + 1}</span><span className="hidden sm:inline">{s}</span>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {step === 1 && (
            <>
              <section className="card p-5">
                <h2 className="mb-3 font-display text-xl">{t('book.chooseDate')}</h2>
                {avail.loading ? <Spinner /> : avail.error ? <ErrorState message={errText(avail.error)} onRetry={avail.reload} /> : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                    {(avail.data ?? []).map((a) => {
                      const closed = a.capacity === 0, full = !closed && a.remaining === 0, off = closed || full;
                      const sel = a.visit_date === visitDate;
                      return (
                        <button key={a.visit_date} type="button" disabled={off} aria-pressed={sel} onClick={() => setVisitDate(a.visit_date)}
                          className={`rounded-lg border px-2 py-2 text-center text-sm transition ${sel ? 'border-gold bg-gold/10 text-gold' : off ? 'cursor-not-allowed border-line text-mute/50' : 'border-line hover:border-gold'}`}>
                          <div className="font-semibold">{date(a.visit_date, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                          <div className={`text-xs ${off ? '' : a.remaining <= LOW_AVAILABILITY_THRESHOLD ? 'text-warn' : 'text-mute'}`}>{closed ? t('book.closed') : full ? t('book.soldOut') : t('book.left', { n: num(a.remaining) })}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
              <section className="card p-5">
                <h2 className="mb-3 font-display text-xl">{t('book.chooseTickets')}</h2>
                {prices.length === 0 ? <Notice kind="warn">{t('dest.noPrices')}</Notice> : (
                  <ul className="divide-y divide-line">
                    {prices.map((p) => {
                      const q = qty[p.category.code] ?? 0;
                      return (
                        <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="font-medium">{l(p.category, 'name')}</p>
                            <p className="text-xs text-mute">{l(p.category, 'description')}</p>
                            <p className="text-sm text-gold">{money(p.price, p.currency)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button type="button" className="h-9 w-9 rounded-lg border border-line hover:border-gold disabled:opacity-40" disabled={q === 0} onClick={() => setQ(p.category.code, q - 1)} aria-label={`- ${l(p.category, 'name')}`}>−</button>
                            <span className="w-8 text-center font-semibold" aria-live="polite">{num(q)}</span>
                            <button type="button" className="h-9 w-9 rounded-lg border border-line hover:border-gold disabled:opacity-40" disabled={count >= maxTickets} onClick={() => setQ(p.category.code, q + 1)} aria-label={`+ ${l(p.category, 'name')}`}>+</button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {overCapacity && <div className="mt-3"><Notice kind="warn">{t('err.not_enough', { n: selected?.remaining ?? 0 })}</Notice></div>}
                {count >= maxTickets && <p className="mt-2 text-xs text-mute">{t('err.max_tickets', { n: maxTickets })}</p>}
              </section>
            </>
          )}

          {step === 2 && (
            <section className="card space-y-4 p-5">
              <h2 className="font-display text-xl">{t('book.yourDetails')}</h2>
              <div><label className="label" htmlFor="cn">{t('auth.fullName')}</label><input id="cn" className="input" value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} /></div>
              <div><label className="label" htmlFor="ce">{t('auth.email')}</label><input id="ce" type="email" className="input" value={cust.email} onChange={(e) => setCust({ ...cust, email: e.target.value })} />{cust.email && !emailOk && <p className="mt-1 text-xs text-bad">{t('err.invalid_email')}</p>}</div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="cp">{t('auth.phone')}</label><input id="cp" type="tel" className="input" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} /></div>
                <div><label className="label" htmlFor="cna">{t('auth.nationality')}</label><input id="cna" className="input" value={cust.nationality} onChange={(e) => setCust({ ...cust, nationality: e.target.value })} /></div>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="card space-y-4 p-5">
              <h2 className="font-display text-xl">{t('book.review')}</h2>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-mute">{t('book.destination')}</dt><dd className="font-medium">{l(d, 'name')}</dd></div>
                <div><dt className="text-mute">{t('book.visitDate')}</dt><dd className="font-medium">{date(visitDate, { dateStyle: 'full' })}</dd></div>
                <div><dt className="text-mute">{t('auth.fullName')}</dt><dd className="font-medium">{cust.name}</dd></div>
                <div><dt className="text-mute">{t('auth.email')}</dt><dd className="font-medium" dir="ltr">{cust.email}</dd></div>
              </dl>
              <Notice kind="info">{t('book.reviewNote')}</Notice>
              {err && <Notice kind="bad">{err}</Notice>}
            </section>
          )}

          <div className="flex justify-between gap-3">
            {step > 1 ? <button className="btn-ghost" onClick={() => setStep((step - 1) as Step)} disabled={busy}>{t('common.back')}</button> : <span />}
            {step < 3 ? (
              <button className="btn-gold" disabled={step === 1 ? !step1Ok : !step2Ok} onClick={() => setStep((step + 1) as Step)}>{t('common.continue')}</button>
            ) : (
              <button className="btn-gold" disabled={busy} onClick={submit}>{busy ? t('common.loading') : t('book.toPayment')}</button>
            )}
          </div>
        </div>

        <aside>
          <div className="card sticky top-24 space-y-3 p-5">
            <h3 className="font-display text-lg">{t('book.summary')}</h3>
            <p className="text-sm text-mute">{l(d, 'name')}{visitDate && <> · {date(visitDate)}</>}</p>
            <ul className="space-y-1 text-sm">
              {prices.filter((p) => (qty[p.category.code] ?? 0) > 0).map((p) => (
                <li key={p.id} className="flex justify-between"><span>{num(qty[p.category.code])} × {l(p.category, 'name')}</span><span>{money(qty[p.category.code] * p.price, p.currency)}</span></li>
              ))}
              {count === 0 && <li className="text-mute">{t('book.noTickets')}</li>}
            </ul>
            <div className="flex items-center justify-between border-t border-line pt-3"><span className="text-mute">{t('book.total')}</span><span className="font-display text-2xl text-gold" aria-live="polite">{money(total)}</span></div>
            <p className="text-xs text-mute">{t('demo.priceNote')}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
