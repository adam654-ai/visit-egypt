import { Fragment, useMemo, useState } from 'react';
import { repo } from '../../data';
import { useAsync } from '../../hooks/useAsync';
import { useErrorText } from '../../hooks/useErrorText';
import { useI18n } from '../../context/I18nContext';
import { EmptyState, ErrorState, Notice, Spinner } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { bookingDisplayStatus, ticketStatus } from '../../services/bookingRules';

export default function AdminBookings() {
  const { t, l, date, money, dateTime } = useI18n();
  const errText = useErrorText();
  const { data, loading, error, reload } = useAsync(() => repo.adminListBookings(), []);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [dest, setDest] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const dests = useMemo(() => { const m = new Map<string, object>(); (data ?? []).forEach((b) => m.set(b.destination_id, b.destination)); return [...m.entries()]; }, [data]);
  const list = useMemo(() => (data ?? []).filter((b) => {
    if (status && bookingDisplayStatus(b) !== status) return false;
    if (dest && b.destination_id !== dest) return false;
    const n = q.trim().toLowerCase();
    return !n || [b.reference, b.customer_name, b.customer_email].join(' ').toLowerCase().includes(n);
  }), [data, q, status, dest]);

  async function cancel(id: string) {
    if (!window.confirm(t('admin.confirmCancel'))) return;
    try { await repo.adminCancelBooking(id); setMsg(''); reload(); } catch (e) { setMsg(errText(e)); }
  }
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={errText(error)} onRetry={reload} />;
  return (
    <div className="space-y-4">
      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <div><label className="label" htmlFor="bq">{t('common.search')}</label><input id="bq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.searchBookings')} /></div>
        <div><label className="label" htmlFor="bs">{t('booking.status')}</label>
          <select id="bs" className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('common.all')}</option>{(['pending', 'confirmed', 'used', 'cancelled', 'expired'] as const).map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}</select></div>
        <div><label className="label" htmlFor="bd">{t('book.destination')}</label>
          <select id="bd" className="input" value={dest} onChange={(e) => setDest(e.target.value)}><option value="">{t('common.all')}</option>{dests.map(([id, d]) => <option key={id} value={id}>{l(d, 'name')}</option>)}</select></div>
      </div>
      {msg && <Notice kind="bad">{msg}</Notice>}
      {list.length === 0 ? <EmptyState title={t('admin.noBookings')} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-start text-xs text-mute"><tr>{['booking.reference', 'auth.fullName', 'book.destination', 'book.visitDate', 'book.total', 'booking.status', ''].map((h, i) => <th key={i} className="px-3 py-2 text-start font-medium">{h && t(h)}</th>)}</tr></thead>
            <tbody>
              {list.map((b) => (
                <Fragment key={b.id}>
                  <tr className="border-b border-line/60 hover:bg-elevated/40">
                    <td className="px-3 py-2 font-mono text-xs text-gold">{b.reference}</td>
                    <td className="px-3 py-2">{b.customer_name}<div className="text-xs text-mute" dir="ltr">{b.customer_email}</div></td>
                    <td className="px-3 py-2">{l(b.destination, 'name')}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{date(b.visit_date)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{money(b.total_amount, b.currency)}</td>
                    <td className="px-3 py-2"><StatusBadge status={bookingDisplayStatus(b)} /></td>
                    <td className="px-3 py-2 text-end whitespace-nowrap">
                      <button className="text-gold hover:underline" onClick={() => setOpen(open === b.id ? null : b.id)}>{open === b.id ? t('common.hide') : t('common.details')}</button>
                      {(b.status === 'pending' || b.status === 'confirmed') && <button className="ms-3 text-bad hover:underline" onClick={() => cancel(b.id)}>{t('common.cancel')}</button>}
                    </td>
                  </tr>
                  {open === b.id && (
                    <tr className="border-b border-line/60 bg-bg/60"><td colSpan={7} className="px-4 py-3">
                      <p className="mb-2 text-xs text-mute">{t('booking.created')}: {dateTime(b.created_at)} · {t('auth.phone')}: {b.customer_phone || '—'}</p>
                      <ul className="space-y-1 text-xs">
                        {b.tickets.map((tk) => <li key={tk.id} className="flex flex-wrap items-center gap-3"><StatusBadge status={ticketStatus(tk, b.visit_date)} /><span>{l(tk, 'category_name')}</span><span>{money(tk.unit_price, tk.currency)}</span><span className="font-mono text-mute" dir="ltr">{tk.ticket_code.slice(0, 16)}…</span></li>)}
                      </ul>
                      {b.payments.length > 0 && <p className="mt-2 text-xs text-mute">{t('booking.payment')}: {b.payments.map((p) => `${t(`pay.status.${p.status}`)} (${t('pay.simBadge')})`).join(', ')}</p>}
                    </td></tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
