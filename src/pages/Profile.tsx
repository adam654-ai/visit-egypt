import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useErrorText } from '../hooks/useErrorText';
import { Notice } from '../components/States';

export default function ProfilePage() {
  const { t, languages } = useI18n();
  const { profile, updateProfile } = useAuth();
  const errText = useErrorText();
  const [f, setF] = useState({ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '', nationality: profile?.nationality ?? '', preferred_language: profile?.preferred_language ?? 'en' });
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try { await updateProfile(f); setMsg({ kind: 'ok', text: t('profile.saved') }); }
    catch (x) { setMsg({ kind: 'bad', text: errText(x) }); } finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="font-display text-3xl">{t('nav.profile')}</h1>
      <p className="mb-6 text-sm text-mute"><span dir="ltr">{profile.email}</span> · {t(`role.${profile.role}`)}</p>
      <form className="card space-y-4 p-5" onSubmit={submit}>
        <div><label className="label" htmlFor="n">{t('auth.fullName')}</label><input id="n" required className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="p">{t('auth.phone')}</label><input id="p" className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <div><label className="label" htmlFor="na">{t('auth.nationality')}</label><input id="na" className="input" value={f.nationality} onChange={(e) => setF({ ...f, nationality: e.target.value })} /></div>
        </div>
        <div>
          <label className="label" htmlFor="pl">{t('profile.preferredLanguage')}</label>
          <select id="pl" className="input" value={f.preferred_language} onChange={(e) => setF({ ...f, preferred_language: e.target.value })}>{languages.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
        </div>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <button className="btn-gold" disabled={busy}>{t('common.save')}</button>
      </form>
    </div>
  );
}
