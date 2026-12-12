import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';
import type { BookingFull, BookingTicket } from '../types';
import { ticketStatus } from '../services/bookingRules';
import { QRImage } from './QRImage';
import { StatusBadge } from './StatusBadge';

export function TicketCard({ booking, ticket, index, large }: { booking: BookingFull; ticket: BookingTicket; index?: number; large?: boolean }) {
  const { t, l, date, money, num } = useI18n();
  const status = ticketStatus(ticket, booking.visit_date);
  const live = status === 'confirmed';
  return (
    <div className={`card overflow-hidden ${live ? 'border-gold/40' : ''}`}>
      <div className={`flex ${large ? 'flex-col items-center gap-4 p-6 text-center' : 'items-center gap-4 p-4'}`}>
        <div className="shrink-0">
          {status === 'pending' ? (
            <div className="flex h-[120px] w-[120px] items-center justify-center rounded-lg border border-dashed border-line px-2 text-center text-xs text-mute">{t('ticket.qrAfterPayment')}</div>
          ) : <QRImage code={ticket.ticket_code} size={large ? 260 : 120} dim={!live} />}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className={`flex items-center gap-2 ${large ? 'justify-center' : ''}`}>
            <StatusBadge status={status} />
            {index !== undefined && <span className="text-xs text-mute">#{num(index)}</span>}
          </div>
          <h3 className="truncate font-display text-lg">{l(booking.destination, 'name')}</h3>
          <p className="text-sm text-mute">{l(ticket, 'category_name')} · {date(booking.visit_date, { dateStyle: 'medium' })}</p>
          <p className="text-xs text-mute">{money(ticket.unit_price, ticket.currency)} · <span className="font-mono text-ink">{booking.reference}</span></p>
          <p className="break-all font-mono text-[11px] text-mute/80" dir="ltr">{large ? ticket.ticket_code : ticket.ticket_code.slice(0, 12) + '…'}</p>
          {ticket.used_at && <p className="text-xs text-mute">{t('ticket.usedAt')}: {new Date(ticket.used_at).toLocaleString()}</p>}
          {!large && <Link to={`/tickets/${ticket.id}`} className="inline-block pt-1 text-sm text-gold hover:underline">{t('ticket.open')} →</Link>}
        </div>
      </div>
      {large && <p className="border-t border-line bg-bg/50 px-4 py-2 text-center text-xs text-mute">{t('ticket.notOfficial')}</p>}
    </div>
  );
}
