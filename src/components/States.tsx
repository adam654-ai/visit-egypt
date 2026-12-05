import type { ReactNode } from 'react';
import { useI18n } from '../context/I18nContext';

export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-mute" role="status">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-gold" />
      <span className="text-sm">{label ?? t('common.loading')}</span>
    </div>
  );
}
export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="mb-1 text-3xl text-gold2">◇</div>
      <h3 className="font-display text-xl">{title}</h3>
      {text && <p className="max-w-md text-sm text-mute">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="card border-bad/40 px-6 py-10 text-center" role="alert">
      <h3 className="font-display text-xl text-bad">{t('common.error')}</h3>
      <p className="mt-1 text-sm text-mute">{message}</p>
      {onRetry && <button className="btn-ghost mt-4" onClick={onRetry}>{t('common.retry')}</button>}
    </div>
  );
}
export function Notice({ kind, children }: { kind: 'ok' | 'bad' | 'warn' | 'info'; children: ReactNode }) {
  const cls = { ok: 'border-ok/40 bg-ok/10 text-ok', bad: 'border-bad/40 bg-bad/10 text-bad', warn: 'border-warn/40 bg-warn/10 text-warn', info: 'border-gold2/40 bg-gold/5 text-gold' }[kind];
  return <div role={kind === 'bad' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}
