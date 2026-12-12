import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { EmptyState, ErrorState, Notice, Spinner } from '../components/States';
import type { PaymentScenario } from '../types';
import { EGYPT_MOBILE_RE, WALLET_PROVIDERS } from '../config/app';

function useCountdown(iso: string | null | undefined) {
  const [left, setLeft] = useState(() => (iso ? Math.max(0, new Date(iso).getTime() - Date.now()) : 0));
  useEffect(() => {
    if (!iso) return;
    const tick = () => setLeft(Math.max(0, new Date(iso).getTime() - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [iso]);
  return left;
}

export default function Checkout() {
  const { bookingId = '' } = useParams();
  const { t, l, money, date, num } = useI18n();
  const errText = useErrorText();
  const nav = useNavigate();
  const { data: b, loading, error, reload } = useAsync(() => repo.getBooking(bookingId), [bookingId]);
  const [scenario, setScenario] = useState<PaymentScenario>('success');
  const [provider, setProvider] = useState<string>(WALLET_PROVIDERS[0]);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const left = useCountdown(b?.hold_expires_at);

  if (loading) return <Spinner />;
  if (error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorState message={errText(error)} onRetry={reload} /></div>;
  if (!b) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState title={t('booking.notFound')} action={<Link className="btn-gold" to="/tickets">{t('nav.myTickets')}</Link>} /></div>;
  if (b.status === 'confirmed') return <Navigate to={`/booking/${b.id}`} replace />;

  const payable = b.status === 'pending' && left > 0;
  const mm = String(Math.floor(left / 60000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  const counts = b.tickets.reduce<Record<string, { name: object; n: number; price: number }>>((m, tk) => {
    (m[tk.category_code] ??= { name: tk, n: 0, price: tk.unit_price }).n++;
    return m;
  }, {});

  async function pay() {
    if (!b) return;
    if (!EGYPT_MOBILE_RE.test(phone)) { setErr(t('pay.badPhone')); return; }
    setBusy(true); setErr(''); setFail(null);
    try {
      const r = await repo.payBookingDemo(b.id, scenario);
      if (r.status === 'succeeded') nav(`/booking/${b.id}`, { replace: true });
      else { setFail(r.failure_reason ?? 'Payment failed'); setBusy(false); }
    } catch (e) { setErr(errText(e)); setBusy(false); reload(); }
  }
  async function cancel() {
    if (!b) return;
    setBusy(true);
    try { await repo.cancelPendingBooking(b.id); nav('/tickets', { replace: true }); } catch (e) { setErr(errText(e)); setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="font-display text-3xl">{t('pay.title')}</h1>
      <div className="mt-4"><Notice kind="info">{t('pay.note')}</Notice></div>

      <div className="mt-6 grid gap-6 md:grid-cols-5">
        <section className="card space-y-4 p-5 md:col-span-3">
          {b.status === 'expired' || (b.status === 'pending' && left === 0) ? (
            <>
              <Notice kind="bad">{t('err.hold_expired')}</Notice>
              <Link to={`/book/${b.destination.slug}`} className="btn-gold">{t('pay.bookAgain')}</Link>
            </>
          ) : b.status === 'cancelled' ? (
            <><Notice kind="bad">{t('pay.cancelled')}</Notice><Link to="/explore" className="btn-gold">{t('nav.explore')}</Link></>
          ) : (
            <>
              <div className="flex items-center justify-between text-sm"><span className="text-mute">{t('pay.holdLeft')}</span><span className="font-mono text-lg text-gold" aria-live="off">{mm}:{ss}</span></div>
              <div className="space-y-3">
                <div>
                  <label className="label" htmlFor="provider">{t('pay.provider')}</label>
                  <select id="provider" className="input" value={provider} onChange={(e) => setProvider(e.target.value)} disabled={busy}>
                    {WALLET_PROVIDERS.map((w) => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="walletPhone">{t('pay.phone')}</label>
                  <input id="walletPhone" type="tel" inputMode="numeric" dir="ltr" maxLength={11} className="input" placeholder="01X XXXX XXXX" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 11))} disabled={busy} />
                  <p className="mt-1 text-xs text-mute">{t('pay.phoneHint')}</p>
                </div>
              </div>
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm font-semibold text-gold">{t('pay.scenario')}</legend>
                {(['success', 'failure'] as const).map((s) => (
                  <label key={s} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${scenario === s ? 'border-gold bg-gold/5' : 'border-line'}`}>
                    <input type="radio" name="scenario" className="mt-1 accent-[#D6B46A]" checked={scenario === s} onChange={() => setScenario(s)} disabled={busy} />
                    <span><span className="block text-sm font-medium">{t(`pay.scenario.${s}`)}</span><span className="block text-xs text-mute">{t(`pay.scenario.${s}.hint`)}</span></span>
                  </label>
                ))}
              </fieldset>
              {fail && (
                <div className="space-y-2">
                  <Notice kind="bad"><strong>{t('pay.failedTitle')}</strong> {t('pay.failedText')}</Notice>
                </div>
              )}
              {err && <Notice kind="bad">{err}</Notice>}
              <div className="flex flex-wrap gap-2">
                <button className="btn-gold flex-1" onClick={pay} disabled={busy || !payable}>
                  {busy ? t('pay.processing') : fail ? t('pay.tryAgain') : t('pay.payBtn', { amount: money(b.total_amount, b.currency) })}
                </button>
                <button className="btn-ghost" onClick={cancel} disabled={busy}>{t('pay.cancelBooking')}</button>
              </div>
            </>
          )}
        </section>

        <aside className="card h-fit space-y-3 p-5 md:col-span-2">
          <h3 className="font-display text-lg">{t('book.summary')}</h3>
          <p className="text-xs text-mute">{t('booking.reference')}: <span className="font-mono text-ink">{b.reference}</span></p>
          <p className="text-sm">{l(b.destination, 'name')}<br /><span className="text-mute">{date(b.visit_date, { dateStyle: 'full' })}</span></p>
          <ul className="space-y-1 text-sm">
            {Object.values(counts).map((c) => <li key={(c.name as { category_code: string }).category_code} className="flex justify-between"><span>{num(c.n)} × {l(c.name, 'category_name')}</span><span>{money(c.n * c.price, b.currency)}</span></li>)}
          </ul>
          <div className="flex items-center justify-between border-t border-line pt-3"><span className="text-mute">{t('book.total')}</span><span className="font-display text-2xl text-gold">{money(b.total_amount, b.currency)}</span></div>
        </aside>
      </div>
    </div>
  );
}
