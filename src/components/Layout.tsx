import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { DemoBanner } from './DemoBanner';
import { APP_NAME } from '../config/app';

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden><path d="M16 5 29 27H3z" fill="none" stroke="#D6B46A" strokeWidth="2" /><path d="M16 13l6 10H10z" fill="#D6B46A" opacity=".35" /></svg>
      <span className="font-display text-xl tracking-wide text-gold">{APP_NAME}</span>
    </Link>
  );
}

export function Layout() {
  const { t, lang, setLang, languages } = useI18n();
  const { profile, isAdmin, isStaff, signOut } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }: { isActive: boolean }) => `px-3 py-2 text-sm transition hover:text-gold ${isActive ? 'text-gold' : 'text-ink'}`;
  const close = () => setOpen(false);

  const items = (
    <>
      <NavLink to="/" end className={link} onClick={close}>{t('nav.home')}</NavLink>
      <NavLink to="/explore" className={link} onClick={close}>{t('nav.explore')}</NavLink>
      {profile && <NavLink to="/tickets" className={link} onClick={close}>{t('nav.myTickets')}</NavLink>}
      {isStaff && <NavLink to="/validate" className={link} onClick={close}>{t('nav.validate')}</NavLink>}
      {isAdmin && <NavLink to="/admin" className={link} onClick={close}>{t('nav.admin')}</NavLink>}
    </>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner />
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <nav className="hidden items-center md:flex">{items}</nav>
          <div className="flex items-center gap-2">
            <select aria-label={t('nav.language')} value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-ink focus:border-gold focus:outline-none">
              {languages.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
            {profile ? (
              <div className="hidden items-center gap-2 md:flex">
                <Link to="/profile" className="max-w-[140px] truncate text-sm text-mute hover:text-gold">{profile.full_name ?? profile.email}</Link>
                <button className="btn-ghost !px-3 !py-1.5" onClick={async () => { await signOut(); nav('/'); }}>{t('nav.signOut')}</button>
              </div>
            ) : (
              <div className="hidden items-center gap-2 md:flex">
                <Link to="/login" className="btn-ghost !px-3 !py-1.5">{t('nav.signIn')}</Link>
                <Link to="/register" className="btn-gold !px-3 !py-1.5">{t('nav.signUp')}</Link>
              </div>
            )}
            <button className="rounded-lg border border-line px-2.5 py-1.5 md:hidden" onClick={() => setOpen(!open)} aria-label="menu" aria-expanded={open}>{open ? '✕' : '☰'}</button>
          </div>
        </div>
        {open && (
          <div className="border-t border-line bg-card px-4 py-3 md:hidden">
            <div className="flex flex-col">{items}</div>
            <div className="mt-3 flex gap-2 border-t border-line pt-3">
              {profile ? (
                <>
                  <Link to="/profile" className="btn-ghost flex-1" onClick={close}>{t('nav.profile')}</Link>
                  <button className="btn-ghost flex-1" onClick={async () => { close(); await signOut(); nav('/'); }}>{t('nav.signOut')}</button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn-ghost flex-1" onClick={close}>{t('nav.signIn')}</Link>
                  <Link to="/register" className="btn-gold flex-1" onClick={close}>{t('nav.signUp')}</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-line bg-card/50 px-4 py-8 text-center text-xs text-mute">
        <p className="font-display text-lg text-gold">{t('app.tagline')}</p>
        <p className="mt-2">{t('demo.footer')}</p>
      </footer>
    </div>
  );
}
