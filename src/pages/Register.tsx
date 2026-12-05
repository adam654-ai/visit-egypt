import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useErrorText } from '../hooks/useErrorText';
import { Notice } from '../components/States';

export default function Register() {
  const { t, lang } = useI18n();
  const { signUp, profile } = useAuth();
  const errText = useErrorText();
  const nav = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/';
  const [f, setF] = useState({ full_name: '', email: '', phone: '', nationality: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (profile) return <Navigate to={from} replace />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (f.password !== f.confirm) { setErr(t('auth.passwordMismatch')); return; }
    setBusy(true);
    try { await signUp({ full_name: f.full_name, email: f.email, phone: f.phone, nationality: f.nationality, password: f.password, preferred_language: lang }); nav(from, { replace: true }); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="font-display text-3xl">{t('auth.signUpTitle')}</h1>
      <p className="mb-6 text-sm text-mute">{t('auth.signUpSub')}</p>
      <form className="card space-y-4 p-5" onSubmit={submit}>
        <div><label className="label" htmlFor="n">{t('auth.fullName')}</label><input id="n" required className="input" value={f.full_name} onChange={set('full_name')} autoComplete="name" /></div>
        <div><label className="label" htmlFor="e">{t('auth.email')}</label><input id="e" type="email" required className="input" value={f.email} onChange={set('email')} autoComplete="email" /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="p">{t('auth.phone')}</label><input id="p" type="tel" className="input" value={f.phone} onChange={set('phone')} autoComplete="tel" /></div>
          <div><label className="label" htmlFor="na">{t('auth.nationality')}</label><input id="na" className="input" value={f.nationality} onChange={set('nationality')} /></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="pw">{t('auth.password')}</label><input id="pw" type="password" required minLength={6} className="input" value={f.password} onChange={set('password')} autoComplete="new-password" /></div>
          <div><label className="label" htmlFor="pw2">{t('auth.confirmPassword')}</label><input id="pw2" type="password" required minLength={6} className="input" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></div>
        </div>
        {err && <Notice kind="bad">{err}</Notice>}
        <Notice kind="info">{t('auth.demoNote')}</Notice>
        <button className="btn-gold w-full" disabled={busy}>{busy ? t('common.loading') : t('nav.signUp')}</button>
        <p className="text-center text-sm text-mute">{t('auth.haveAccount')} <Link to="/login" state={{ from }} className="text-gold hover:underline">{t('nav.signIn')}</Link></p>
      </form>
    </div>
  );
}
