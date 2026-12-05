import { useState } from 'react';
import { repo } from '../../data';
import { useAsync } from '../../hooks/useAsync';
import { useErrorText } from '../../hooks/useErrorText';
import { useI18n } from '../../context/I18nContext';
import { ErrorState, Notice, Spinner } from '../../components/States';
import { Modal } from '../../components/Modal';
import type { TicketCategory } from '../../types';

type Form = Record<string, string | number | boolean>;

export default function AdminCategories() {
  const { t, l, languages } = useI18n();
  const errText = useErrorText();
  const { data, loading, error, reload } = useAsync(() => repo.listTicketCategories({ includeInactive: true }), []);
  const [edit, setEdit] = useState<Form | null>(null);
  const [err, setErr] = useState('');

  const blank = (): Form => ({ code: '', sort_order: (data?.length ?? 0) + 1, is_active: true, ...Object.fromEntries(languages.flatMap((lg) => [[`name_${lg.code}`, ''], [`description_${lg.code}`, '']])) });
  const fromCat = (c: TicketCategory): Form => ({ id: c.id, code: c.code, sort_order: c.sort_order, is_active: c.is_active, ...Object.fromEntries(languages.flatMap((lg) => [[`name_${lg.code}`, String(c[`name_${lg.code}`] ?? '')], [`description_${lg.code}`, String(c[`description_${lg.code}`] ?? '')]])) });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    setErr('');
    try {
      await repo.adminSaveTicketCategory(edit as unknown as Parameters<typeof repo.adminSaveTicketCategory>[0]);
      setEdit(null); reload();
    } catch (x) { setErr(errText(x)); }
  }
  async function toggle(c: TicketCategory) {
    try { await repo.adminSaveTicketCategory({ ...c, is_active: !c.is_active }); reload(); } catch (x) { setErr(errText(x)); }
  }
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={errText(error)} onRetry={reload} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><p className="text-sm text-mute">{t('admin.categoriesHint')}</p><button className="btn-gold" onClick={() => { setErr(''); setEdit(blank()); }}>{t('admin.addCategory')}</button></div>
      {err && !edit && <Notice kind="bad">{err}</Notice>}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-xs text-mute"><tr><th className="px-3 py-2 text-start">{t('admin.code')}</th><th className="px-3 py-2 text-start">{t('admin.name')}</th><th className="px-3 py-2 text-start">{t('admin.order')}</th><th className="px-3 py-2 text-start">{t('admin.active')}</th><th /></tr></thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id} className="border-b border-line/60">
                <td className="px-3 py-2 font-mono text-xs text-mute">{c.code}</td>
                <td className="px-3 py-2">{l(c, 'name')}</td>
                <td className="px-3 py-2">{c.sort_order}</td>
                <td className="px-3 py-2"><button onClick={() => toggle(c)} className={`chip ${c.is_active ? 'border-ok/40 text-ok' : 'border-line text-mute'}`}>{c.is_active ? t('admin.active') : t('admin.inactive')}</button></td>
                <td className="px-3 py-2 text-end"><button className="text-gold hover:underline" onClick={() => { setErr(''); setEdit(fromCat(c)); }}>{t('common.edit')}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal title={edit.id ? t('common.edit') : t('admin.addCategory')} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-3">
            <div><label className="label" htmlFor="code">{t('admin.code')}</label><input id="code" className="input font-mono" dir="ltr" required pattern="[a-z_]+" disabled={!!edit.id} value={String(edit.code)} onChange={(e) => setEdit({ ...edit, code: e.target.value })} /><p className="mt-1 text-xs text-mute">{t('admin.codeHint')}</p></div>
            {languages.map((lg) => (
              <div key={lg.code} className="grid gap-2 rounded-lg border border-line p-3">
                <p className="text-xs font-semibold text-gold">{lg.label}</p>
                <input className="input" required placeholder={t('admin.name')} dir={lg.dir} value={String(edit[`name_${lg.code}`] ?? '')} onChange={(e) => setEdit({ ...edit, [`name_${lg.code}`]: e.target.value })} />
                <input className="input" placeholder={t('admin.description')} dir={lg.dir} value={String(edit[`description_${lg.code}`] ?? '')} onChange={(e) => setEdit({ ...edit, [`description_${lg.code}`]: e.target.value })} />
              </div>
            ))}
            <div><label className="label" htmlFor="so">{t('admin.order')}</label><input id="so" type="number" className="input" value={Number(edit.sort_order)} onChange={(e) => setEdit({ ...edit, sort_order: Number(e.target.value) })} /></div>
            {err && <Notice kind="bad">{err}</Notice>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t('common.cancel')}</button><button className="btn-gold">{t('common.save')}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
