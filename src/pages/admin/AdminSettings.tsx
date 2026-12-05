import { useState } from 'react';
import { repo } from '../../data';
import { useAsync } from '../../hooks/useAsync';
import { useErrorText } from '../../hooks/useErrorText';
import { useI18n } from '../../context/I18nContext';
import { ErrorState, Notice, Spinner } from '../../components/States';

export default function AdminSettings() {
  const { t, num } = useI18n();
  const errText = useErrorText();
  const { data, loading, error, reload } = useAsync(() => repo.getSettings(), []);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [hold, setHold] = useState<string>('');
  const [max, setMax] = useState<string>('');

  async function setKey(key: string, value: unknown) {
    try { await repo.adminSetSetting(key, value); setMsg({ kind: 'ok', text: t('common.saved') }); reload(); } catch (e) { setMsg({ kind: 'bad', text: errText(e) }); }
  }
  async function expire() {
    try { const r = await repo.adminExpireStaleRecords(); setMsg({ kind: 'ok', text: t('admin.expired', { a: num(r.expired_hold_tickets), b: num(r.expired_unused_tickets) }) }); } catch (e) { setMsg({ kind: 'bad', text: errText(e) }); }
  }
  async function reset() {
    if (!window.confirm(t('admin.confirmReset'))) return;
    await repo.resetDemoData();
    window.location.hash = '#/'; window.location.reload();
  }
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={errText(error)} onRetry={reload} />;
  const holdV = hold || String(data.booking_hold_minutes);
  const maxV = max || String(data.max_tickets_per_booking);
  return (
    <div className="max-w-2xl space-y-5">
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <section className="card space-y-4 p-5">
        <h2 className="font-display text-xl">{t('admin.settings')}</h2>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 accent-[#D6B46A]" checked={Boolean(data.demo_payments_enabled)} onChange={(e) => setKey('demo_payments_enabled', e.target.checked)} />
          <span><span className="block font-medium">{t('admin.set.payments')}</span><span className="text-xs text-mute">{t('admin.set.paymentsHint')}</span></span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 accent-[#D6B46A]" checked={Boolean(data.enforce_visit_date)} onChange={(e) => setKey('enforce_visit_date', e.target.checked)} />
          <span><span className="block font-medium">{t('admin.set.enforce')}</span><span className="text-xs text-mute">{t('admin.set.enforceHint')}</span></span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="hold">{t('admin.set.hold')}</label><div className="flex gap-2"><input id="hold" type="number" min={1} max={120} className="input" value={holdV} onChange={(e) => setHold(e.target.value)} /><button className="btn-ghost" onClick={() => setKey('booking_hold_minutes', Math.max(1, Number(holdV) || 15))}>{t('common.save')}</button></div></div>
          <div><label className="label" htmlFor="max">{t('admin.set.max')}</label><div className="flex gap-2"><input id="max" type="number" min={1} max={100} className="input" value={maxV} onChange={(e) => setMax(e.target.value)} /><button className="btn-ghost" onClick={() => setKey('max_tickets_per_booking', Math.max(1, Number(maxV) || 30))}>{t('common.save')}</button></div></div>
        </div>
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="font-display text-xl">{t('admin.maintenance')}</h2>
        <div className="flex flex-wrap gap-3">
          <button className="btn-ghost" onClick={expire}>{t('admin.expireNow')}</button>
          <button className="btn-danger" onClick={reset}>{t('admin.resetDemo')}</button>
        </div>
        <p className="text-xs text-mute">{t('admin.resetHint')}</p>
      </section>
    </div>
  );
}
