import { repo } from '../../data';
import { useAsync } from '../../hooks/useAsync';
import { useErrorText } from '../../hooks/useErrorText';
import { useI18n } from '../../context/I18nContext';
import { useAuth } from '../../context/AuthContext';
import { ErrorState, Notice, Spinner } from '../../components/States';
import { useState } from 'react';
import { ROLES } from '../../config/app';
import type { RoleName } from '../../types';

export default function AdminCustomers() {
  const { t, date } = useI18n();
  const { profile } = useAuth();
  const errText = useErrorText();
  const { data, loading, error, reload } = useAsync(() => repo.adminListProfiles(), []);
  const bookings = useAsync(() => repo.adminListBookings(), []);
  const [msg, setMsg] = useState('');
  async function setRole(id: string, role: RoleName) {
    try { await repo.adminSetUserRole(id, role); setMsg(''); reload(); } catch (e) { setMsg(errText(e)); }
  }
  if (loading || bookings.loading) return <Spinner />;
  if (error || !data) return <ErrorState message={errText(error)} onRetry={reload} />;
  return (
    <div className="space-y-4">
      {msg && <Notice kind="bad">{msg}</Notice>}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-xs text-mute"><tr>{['auth.fullName', 'auth.email', 'auth.phone', 'admin.role', 'admin.bookingsCount', 'admin.joined'].map((h) => <th key={h} className="px-3 py-2 text-start font-medium">{t(h)}</th>)}</tr></thead>
          <tbody>
            {data.map((p) => (
              <tr key={p.id} className="border-b border-line/60">
                <td className="px-3 py-2">{p.full_name}</td>
                <td className="px-3 py-2" dir="ltr">{p.email}</td>
                <td className="px-3 py-2" dir="ltr">{p.phone || '—'}</td>
                <td className="px-3 py-2">
                  <select aria-label={t('admin.role')} className="rounded-lg border border-line bg-bg px-2 py-1 text-xs" value={p.role} disabled={p.id === profile?.id} onChange={(e) => setRole(p.id, e.target.value as RoleName)}>
                    {ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
                  </select>
                </td>
                <td className="px-3 py-2">{(bookings.data ?? []).filter((b) => b.user_id === p.id).length}</td>
                <td className="px-3 py-2">{date(p.created_at.slice(0, 10))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
