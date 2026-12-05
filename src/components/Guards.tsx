import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { Spinner, EmptyState } from './States';
import { Link } from 'react-router-dom';

export function RequireAuth() {
  const { profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!profile) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  return <Outlet />;
}

export function RequireRole({ role }: { role: 'staff' | 'admin' }) {
  const { profile, loading, isAdmin, isStaff } = useAuth();
  const { t } = useI18n();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!profile) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  const ok = role === 'admin' ? isAdmin : isStaff;
  if (!ok) return <div className="mx-auto max-w-2xl px-4 py-16"><EmptyState title={t('guard.denied')} text={t('guard.deniedText')} action={<Link className="btn-gold" to="/">{t('nav.home')}</Link>} /></div>;
  return <Outlet />;
}
