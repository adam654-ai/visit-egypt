import { useCallback, useRef, useState } from 'react';
import { repo } from '../data';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { Notice } from '../components/States';
import { QrScanner } from '../components/QrScanner';
import type { LookupResult } from '../types';

/** Staff/admin ticket validation. Used by /validate and embedded in the admin dashboard. */
export function ValidatePanel() {
  const { t, l, date, dateTime } = useI18n();
  const errText = useErrorText();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<LookupResult | null>(null);
  const [err, setErr] = useState('');
  const [history, setHistory] = useState<LookupResult[]>([]);
  const lastScan = useRef({ code: '', at: 0 });

  const run = useCallback(async (raw: string) => {
    if (!raw.trim()) return;
    setBusy(true); setErr('');
    try {
      const r = await repo.redeemTicket(raw);
      setRes(r);
      setHistory((h) => [r, ...h].slice(0, 8));
    } catch (e) { setErr(errText(e)); setRes(null); } finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Camera fires many times per second for the same QR: debounce so one scan = one redeem attempt.
  const onScan = useCallback((text: string) => {
    const now = Date.now();
    if (lastScan.current.code === text && now - lastScan.current.at < 4000) return;
    lastScan.current = { code: text, at: now };
    setCode(text);
    run(text);
  }, [run]);

  const ok = res?.status === 'redeemed';
  const tone = ok ? 'border-ok/60 bg-ok/10' : res?.status === 'already_used' ? 'border-warn/60 bg-warn/10' : 'border-bad/60 bg-bad/10';

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-5">
        <form className="card space-y-3 p-5" onSubmit={(e) => { e.preventDefault(); run(code); }}>
          <label className="label" htmlFor="code">{t('validate.manual')}</label>
          <input id="code" dir="ltr" className="input font-mono" value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('validate.placeholder')} autoComplete="off" spellCheck={false} />
          <button className="btn-gold w-full" disabled={busy || !code.trim()}>{busy ? t('common.loading') : t('validate.check')}</button>
        </form>
        <div className="card p-5">
          <h3 className="mb-3 font-display text-lg">{t('validate.scan')}</h3>
          <QrScanner onCode={onScan} />
        </div>
      </div>

      <div className="space-y-4">
        {err && <Notice kind="bad">{err}</Notice>}
        {!res && !err && <div className="card px-6 py-12 text-center text-mute">{t('validate.waiting')}</div>}
        {res && (
          <div className={`rounded-xl border-2 p-6 text-center ${tone}`} role="status">
            <div className="text-5xl">{ok ? '✓' : res.status === 'already_used' ? '⚠' : '✕'}</div>
            <h2 className="mt-2 font-display text-3xl">{t(`validate.result.${res.status}`)}</h2>
            {res.status === 'already_used' && res.used_at && <p className="mt-1 text-sm">{t('validate.usedAt', { time: dateTime(res.used_at) })}</p>}
            {res.status !== 'not_found' && (
              <dl className="mt-4 space-y-1 text-start text-sm">
                <div className="flex justify-between gap-3"><dt className="text-mute">{t('book.destination')}</dt><dd>{l(res, 'destination')}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-mute">{t('ticket.category')}</dt><dd>{l(res, 'category')}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-mute">{t('book.visitDate')}</dt><dd>{res.visit_date && date(res.visit_date)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-mute">{t('booking.reference')}</dt><dd className="font-mono">{res.booking_reference}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-mute">{t('validate.holder')}</dt><dd>{res.customer_name}</dd></div>
              </dl>
            )}
          </div>
        )}
        {history.length > 0 && (
          <div className="card p-4">
            <h3 className="mb-2 text-sm font-semibold text-gold">{t('validate.recent')}</h3>
            <ul className="space-y-1 text-sm">
              {history.map((h, i) => <li key={i} className="flex justify-between gap-3"><span className="font-mono text-xs text-mute">{h.booking_reference ?? '—'}</span><span className={h.status === 'redeemed' ? 'text-ok' : h.status === 'already_used' ? 'text-warn' : 'text-bad'}>{t(`validate.result.${h.status}`)}</span></li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Validate() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-4xl">{t('validate.title')}</h1>
      <p className="mb-6 text-mute">{t('validate.sub')}</p>
      <ValidatePanel />
    </div>
  );
}
