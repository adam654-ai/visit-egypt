import { NavLink, Outlet } from 'react-router-dom';
import { useI18n } from '../../context/I18nContext';

const links = [
  { to: '/admin', end: true, key: 'admin.overview' },
  { to: '/admin/destinations', key: 'admin.destinations' },
  { to: '/admin/categories', key: 'admin.categories' },
  { to: '/admin/bookings', key: 'admin.bookings' },
  { to: '/admin/validate', key: 'admin.validate' },
  { to: '/admin/customers', key: 'admin.customers' },
  { to: '/admin/settings', key: 'admin.settings' },
];

export default function AdminLayout() {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-4 font-display text-3xl">{t('nav.admin')}</h1>
      <div className="-mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line px-4 pb-px">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `whitespace-nowrap border-b-2 px-4 py-2 text-sm transition ${isActive ? 'border-gold text-gold' : 'border-transparent text-mute hover:text-ink'}`}>{t(l.key)}</NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  );
}
