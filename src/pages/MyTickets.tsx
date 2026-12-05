import { useState } from 'react';
import { Link } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { EmptyState, ErrorState, Spinner } from '../components/States';
import { StatusBadge } from '../components/StatusBadge';
import { bookingDisplayStatus, isUpcoming } from '../services/bookingRules';

export default function MyTickets() {
  const { t, l, date, money, num } = useI18n();
  const errText = useErrorText();
  const { data, loading, error, reload } = useAsync(() => repo.listMyBookings(), []);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const upcoming = (data ?? []).filter(isUpcoming);
  const past = (data ?? []).filter((b) => !isUpcoming(b));
  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-4xl">{t('nav.myTickets')}</h1>
      <div className="my-6 flex gap-2" role="tablist">
        {(['upcoming', 'past'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-lg border px-4 py-2 text-sm ${tab === k ? 'border-gold bg-gold/10 text-gold' : 'border-line text-mute hover:text-ink'}`}>
            {t(`tickets.${k}`)} ({num(k === 'upcoming' ? upcoming.length : past.length)})
          </button>
        ))}
      </div>
      {loading ? <Spinner /> : error ? <ErrorState message={errText(error)} onRetry={reload} /> : list.length === 0 ? (
        <EmptyState title={t(`tickets.empty.${tab}`)} text={t('tickets.emptyText')} action={<Link to="/explore" className="btn-gold">{t('nav.explore')}</Link>} />
      ) : (
        <ul className="space-y-3">
          {list.map((b) => {
            const st = bookingDisplayStatus(b);
            return (
              <li key={b.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><StatusBadge status={st} /><span className="font-mono text-xs text-mute">{b.reference}</span></div>
                  <h3 className="mt-1 font-display text-xl">{l(b.destination, 'name')}</h3>
                  <p className="text-sm text-mute">{date(b.visit_date, { dateStyle: 'full' })} · {t('booking.ticketCount', { n: num(b.tickets.length) })} · {money(b.total_amount, b.currency)}</p>
                </div>
                <div className="flex gap-2">
                  {st === 'pending' ? <Link className="btn-gold" to={`/checkout/${b.id}`}>{t('tickets.completePayment')}</Link> : <Link className="btn-ghost" to={`/booking/${b.id}`}>{t('tickets.viewTickets')}</Link>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
