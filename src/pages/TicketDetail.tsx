import { Link, useParams } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { EmptyState, ErrorState, Spinner } from '../components/States';
import { TicketCard } from '../components/TicketCard';

export default function TicketDetail() {
  const { ticketId = '' } = useParams();
  const { t } = useI18n();
  const errText = useErrorText();
  const { data, loading, error, reload } = useAsync(() => repo.listMyBookings(), []);
  if (loading) return <Spinner />;
  if (error) return <div className="mx-auto max-w-lg px-4 py-10"><ErrorState message={errText(error)} onRetry={reload} /></div>;
  const booking = (data ?? []).find((b) => b.tickets.some((x) => x.id === ticketId));
  const ticket = booking?.tickets.find((x) => x.id === ticketId);
  if (!booking || !ticket) return <div className="mx-auto max-w-lg px-4 py-16"><EmptyState title={t('ticket.notFound')} action={<Link className="btn-gold" to="/tickets">{t('nav.myTickets')}</Link>} /></div>;
  const idx = booking.tickets.findIndex((x) => x.id === ticketId) + 1;
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <Link to={`/booking/${booking.id}`} className="text-sm text-mute hover:text-gold">← {t('booking.details')}</Link>
      <div className="mt-3"><TicketCard booking={booking} ticket={ticket} index={idx} large /></div>
      <button className="btn-ghost mt-4 w-full print:hidden" onClick={() => window.print()}>{t('booking.print')}</button>
    </div>
  );
}
