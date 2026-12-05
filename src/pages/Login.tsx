import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useErrorText } from '../hooks/useErrorText';
import { DEMO_ACCOUNTS } from '../data/seed';
import { Notice } from '../components/States';

export default function Login() {
  const { t } = useI18n();
  const { signIn, profile } = useAuth();
  const errText = useErrorText();
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (profile) return <Navigate to={from} replace />;

  async function go(e: string, p: string) {
    setBusy(true); setErr('');
    try { await signIn(e, p); nav(from, { replace: true }); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="font-display text-3xl">{t('auth.signInTitle')}</h1>
      <p className="mb-6 text-sm text-mute">{t('auth.signInSub')}</p>
      <form className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); go(email, password); }}>
        <div><label className="label" htmlFor="email">{t('auth.email')}</label><input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="pw">{t('auth.password')}</label><input id="pw" type="password" required autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {err && <Notice kind="bad">{err}</Notice>}
        <button className="btn-gold w-full" disabled={busy}>{busy ? t('common.loading') : t('nav.signIn')}</button>
        <p className="text-center text-sm text-mute">{t('auth.noAccount')} <Link to="/register" state={{ from }} className="text-gold hover:underline">{t('nav.signUp')}</Link></p>
      </form>
      <div className="card mt-5 space-y-2 p-4 text-sm">
        <p className="font-semibold text-gold">{t('auth.demoAccounts')}</p>
        <p className="text-xs text-mute">{t('auth.demoAccountsNote')}</p>
        {(['customer', 'staff', 'admin'] as const).map((r) => (
          <button key={r} type="button" disabled={busy} onClick={() => go(DEMO_ACCOUNTS[r].email, DEMO_ACCOUNTS[r].password)} className="flex w-full items-center justify-between rounded-lg border border-line px-3 py-2 text-start hover:border-gold">
            <span>{t(`role.${r}`)}</span><span className="text-xs text-mute" dir="ltr">{DEMO_ACCOUNTS[r].email}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
