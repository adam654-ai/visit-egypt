import { Link } from 'react-router-dom';
import { repo } from '../../data';
import { useAsync } from '../../hooks/useAsync';
import { useErrorText } from '../../hooks/useErrorText';
import { useI18n } from '../../context/I18nContext';
import { ErrorState, Notice, Spinner } from '../../components/States';

export default function AdminDashboard() {
  const { t, l, money, num, date } = useI18n();
  const errText = useErrorText();
  const { data: s, loading, error, reload } = useAsync(() => repo.adminDashboardStats(), []);
  if (loading) return <Spinner />;
  if (error || !s) return <ErrorState message={errText(error)} onRetry={reload} />;
  const max = Math.max(1, ...s.popular_destinations.map((p) => p.tickets));
  const cards = [
    { k: 'admin.stat.bookings', v: num(s.total_bookings) },
    { k: 'admin.stat.confirmed', v: num(s.confirmed_bookings) },
    { k: 'admin.stat.revenue', v: money(s.revenue_demo_simulated) },
    { k: 'admin.stat.customers', v: num(s.total_customers) },
    { k: 'admin.stat.used', v: num(s.tickets_used) },
  ];
  return (
    <div className="space-y-6">
      <Notice kind="warn">{t('admin.revenueNote')}</Notice>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => <div key={c.k} className="card p-4"><p className="text-xs text-mute">{t(c.k)}</p><p className="mt-1 font-display text-2xl text-gold">{c.v}</p></div>)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card min-w-0 p-5">
          <h2 className="mb-4 font-display text-xl">{t('admin.popular')}</h2>
          <ul className="space-y-3">
            {s.popular_destinations.map((p) => (
              <li key={p.id}>
                <div className="mb-1 flex justify-between text-sm"><span>{l(p, 'name')}</span><span className="text-mute">{num(p.tickets)}</span></div>
                <div className="h-2 rounded-full bg-elevated"><div className="h-2 rounded-full bg-gold" style={{ width: `${(p.tickets / max) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card min-w-0 p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-xl">{t('admin.recent')}</h2><Link to="/admin/bookings" className="text-sm text-gold hover:underline">{t('home.seeAll')}</Link></div>
          <ul className="divide-y divide-line text-sm">
            {s.recent_bookings.length === 0 && <li className="py-3 text-mute">{t('admin.noBookings')}</li>}
            {s.recent_bookings.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0"><p className="font-mono text-xs text-gold">{b.reference}</p><p className="truncate text-mute">{b.customer_name} · {b.destination_en} · {date(b.visit_date)}</p></div>
                <span className={`chip ${b.status === 'confirmed' ? 'border-ok/40 text-ok' : b.status === 'pending' ? 'border-warn/40 text-warn' : 'border-bad/40 text-bad'}`}>{t(`status.${b.status}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
