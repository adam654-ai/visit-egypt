import { Link, useParams } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { EmptyState, ErrorState, Notice, Spinner } from '../components/States';
import { TicketCard } from '../components/TicketCard';
import { StatusBadge } from '../components/StatusBadge';
import { bookingDisplayStatus } from '../services/bookingRules';

export default function BookingConfirmation() {
  const { bookingId = '' } = useParams();
  const { t, l, money, date, dateTime } = useI18n();
  const errText = useErrorText();
  const { data: b, loading, error, reload } = useAsync(() => repo.getBooking(bookingId), [bookingId]);
  if (loading) return <Spinner />;
  if (error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorState message={errText(error)} onRetry={reload} /></div>;
  if (!b) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState title={t('booking.notFound')} action={<Link className="btn-gold" to="/tickets">{t('nav.myTickets')}</Link>} /></div>;
  const pay = b.payments.find((p) => p.status === 'succeeded');
  const confirmed = b.status === 'confirmed';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {confirmed ? (
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-ok/50 bg-ok/10 text-2xl text-ok">✓</div>
          <h1 className="font-display text-3xl">{t('booking.confirmedTitle')}</h1>
          <p className="mt-1 text-mute">{t('booking.confirmedSub')}</p>
        </div>
      ) : <h1 className="mb-4 font-display text-3xl">{t('booking.details')}</h1>}

      <div className="card mb-6 grid gap-4 p-5 text-sm sm:grid-cols-4">
        <div><p className="text-mute">{t('booking.reference')}</p><p className="font-mono text-lg text-gold">{b.reference}</p></div>
        <div><p className="text-mute">{t('book.destination')}</p><p className="font-medium">{l(b.destination, 'name')}</p></div>
        <div><p className="text-mute">{t('book.visitDate')}</p><p className="font-medium">{date(b.visit_date, { dateStyle: 'full' })}</p></div>
        <div><p className="text-mute">{t('booking.status')}</p><StatusBadge status={bookingDisplayStatus(b)} /></div>
        <div><p className="text-mute">{t('book.total')}</p><p className="font-medium">{money(b.total_amount, b.currency)}</p></div>
        <div><p className="text-mute">{t('booking.tickets')}</p><p className="font-medium">{b.tickets.length}</p></div>
        <div className="sm:col-span-2"><p className="text-mute">{t('booking.payment')}</p><p className="font-medium">{pay ? <>{t('booking.simulatedPaid')} · {pay.paid_at && dateTime(pay.paid_at)}</> : t('booking.notPaid')}</p></div>
      </div>

      <div className="mb-6"><Notice kind="warn">{t('booking.notOfficial')}</Notice></div>

      <h2 className="mb-3 font-display text-2xl">{t('booking.yourTickets')}</h2>
      <div className="grid gap-4 md:grid-cols-2">{b.tickets.map((tk, i) => <TicketCard key={tk.id} booking={b} ticket={tk} index={i + 1} />)}</div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/tickets" className="btn-gold">{t('nav.myTickets')}</Link>
        <Link to="/explore" className="btn-ghost">{t('booking.bookMore')}</Link>
        <button className="btn-ghost print:hidden" onClick={() => window.print()}>{t('booking.print')}</button>
      </div>
    </div>
  );
}
