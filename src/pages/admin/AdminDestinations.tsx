import { useState } from 'react';
import { repo } from '../../data';
import { useAsync } from '../../hooks/useAsync';
import { useErrorText } from '../../hooks/useErrorText';
import { useI18n } from '../../context/I18nContext';
import { EmptyState, ErrorState, Notice, Spinner } from '../../components/States';
import { Modal } from '../../components/Modal';
import { Img } from '../../components/Img';
import { DESTINATION_CATEGORIES } from '../../config/app';
import type { DestinationCategory, DestinationFull, TicketCategory } from '../../types';
import { addDays, todayISO } from '../../utils/date';

const LOCALIZED_FIELDS = ['name', 'description', 'governorate', 'location', 'visiting_info', 'history'] as const;
interface FormState {
  id?: string; slug: string; category: DestinationCategory; daily_capacity: number; is_featured: boolean; is_active: boolean;
  text: Record<string, string>; // `${field}_${lang}`
  images: string; // one URL per line
  prices: Record<string, { price: number; is_active: boolean }>; // by category id
}

export default function AdminDestinations() {
  const { t, l, languages, money } = useI18n();
  const errText = useErrorText();
  const dests = useAsync(() => repo.listDestinations({ includeInactive: true }), []);
  const cats = useAsync(() => repo.listTicketCategories({ includeInactive: false }), []);
  const [form, setForm] = useState<FormState | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [overrideFor, setOverrideFor] = useState<DestinationFull | null>(null);

  function blank(c: TicketCategory[]): FormState {
    return {
      slug: '', category: 'archaeological_site', daily_capacity: 1000, is_featured: false, is_active: true,
      text: Object.fromEntries(languages.flatMap((lg) => LOCALIZED_FIELDS.map((f) => [`${f}_${lg.code}`, '']))),
      images: '', prices: Object.fromEntries(c.map((x) => [x.id, { price: 0, is_active: true }])),
    };
  }
  function fromDest(d: DestinationFull, c: TicketCategory[]): FormState {
    return {
      id: d.id, slug: d.slug, category: d.category, daily_capacity: d.daily_capacity, is_featured: d.is_featured, is_active: d.is_active,
      text: Object.fromEntries(languages.flatMap((lg) => LOCALIZED_FIELDS.map((f) => [`${f}_${lg.code}`, String(d[`${f}_${lg.code}`] ?? '')]))),
      images: d.images.map((i) => i.image_url).join('\n'),
      prices: Object.fromEntries(c.map((x) => { const p = d.prices.find((y) => y.category_id === x.id); return [x.id, { price: p?.price ?? 0, is_active: p?.is_active ?? false }]; })),
    };
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true); setErr('');
    try {
      const text: Record<string, string | null> = {};
      for (const [k, v] of Object.entries(form.text)) text[k] = v.trim() === '' && !/^(name|description|governorate)_/.test(k) ? null : v.trim();
      await repo.adminSaveDestination({
        destination: { id: form.id, slug: form.slug, category: form.category, daily_capacity: Math.max(0, Math.floor(form.daily_capacity)), is_featured: form.is_featured, is_active: form.is_active, ...text },
        images: form.images.split('\n').map((s) => s.trim()).filter(Boolean).map((image_url) => ({ image_url })),
        prices: Object.entries(form.prices).map(([category_id, p]) => ({ category_id, price: Number(p.price) || 0, is_active: p.is_active })),
      });
      setForm(null); dests.reload();
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }
  async function toggleActive(d: DestinationFull) { try { await repo.adminSetDestinationActive(d.id, !d.is_active); dests.reload(); } catch (x) { setErr(errText(x)); } }
  async function remove(d: DestinationFull) {
    if (!window.confirm(t('admin.confirmDelete', { name: l(d, 'name') }))) return;
    try { await repo.adminDeleteDestination(d.id); setErr(''); dests.reload(); } catch (x) { setErr(errText(x)); }
  }

  if (dests.loading || cats.loading) return <Spinner />;
  if (dests.error || !dests.data) return <ErrorState message={errText(dests.error)} onRetry={dests.reload} />;
  const catList = cats.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3"><p className="text-sm text-mute">{t('admin.destinationsHint')}</p><button className="btn-gold shrink-0" onClick={() => { setErr(''); setForm(blank(catList)); }}>{t('admin.addDestination')}</button></div>
      {err && !form && <Notice kind="bad">{err}</Notice>}
      {dests.data.length === 0 ? <EmptyState title={t('explore.emptyTitle')} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-xs text-mute"><tr><th className="px-3 py-2" /><th className="px-3 py-2 text-start">{t('admin.name')}</th><th className="px-3 py-2 text-start">{t('explore.category')}</th><th className="px-3 py-2 text-start">{t('admin.capacity')}</th><th className="px-3 py-2 text-start">{t('dest.prices')}</th><th className="px-3 py-2 text-start">{t('admin.active')}</th><th /></tr></thead>
            <tbody>
              {dests.data.map((d) => (
                <tr key={d.id} className="border-b border-line/60">
                  <td className="px-3 py-2"><Img src={d.cover_image_url} alt={l(d, 'name')} className="h-10 w-14 rounded" /></td>
                  <td className="px-3 py-2">{l(d, 'name')}{d.is_featured && <span className="ms-2 text-gold">★</span>}<div className="text-xs text-mute">{l(d, 'governorate')}</div></td>
                  <td className="px-3 py-2">{t(`category.${d.category}`)}</td>
                  <td className="px-3 py-2">{d.daily_capacity}</td>
                  <td className="px-3 py-2 text-xs text-mute">{d.prices.filter((p) => p.is_active).map((p) => `${l(p.category, 'name')}: ${money(p.price, p.currency)}`).join(' · ')}</td>
                  <td className="px-3 py-2"><button onClick={() => toggleActive(d)} className={`chip ${d.is_active ? 'border-ok/40 text-ok' : 'border-line text-mute'}`}>{d.is_active ? t('admin.active') : t('admin.inactive')}</button></td>
                  <td className="space-x-3 px-3 py-2 text-end whitespace-nowrap rtl:space-x-reverse">
                    <button className="text-gold hover:underline" onClick={() => { setErr(''); setForm(fromDest(d, catList)); }}>{t('common.edit')}</button>
                    <button className="text-gold hover:underline" onClick={() => setOverrideFor(d)}>{t('admin.availability')}</button>
                    <button className="text-bad hover:underline" onClick={() => remove(d)}>{t('common.delete')}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <Modal wide title={form.id ? t('admin.editDestination') : t('admin.addDestination')} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className="label" htmlFor="slug">{t('admin.slug')}</label><input id="slug" required dir="ltr" pattern="[a-z0-9\-]+" className="input font-mono" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></div>
              <div><label className="label" htmlFor="cat">{t('explore.category')}</label><select id="cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DestinationCategory })}>{DESTINATION_CATEGORIES.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}</select></div>
              <div><label className="label" htmlFor="cap">{t('admin.capacity')}</label><input id="cap" type="number" min={0} className="input" value={form.daily_capacity} onChange={(e) => setForm({ ...form, daily_capacity: Number(e.target.value) })} /></div>
            </div>
            <div className="flex gap-6 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#D6B46A]" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />{t('admin.featured')}</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#D6B46A]" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />{t('admin.active')}</label>
            </div>
            {languages.map((lg) => (
              <fieldset key={lg.code} className="grid gap-2 rounded-lg border border-line p-3">
                <legend className="px-1 text-xs font-semibold text-gold">{lg.label}</legend>
                {LOCALIZED_FIELDS.map((f) => {
                  const key = `${f}_${lg.code}`;
                  const multiline = f === 'description' || f === 'visiting_info' || f === 'history';
                  const required = f === 'name' || f === 'description' || f === 'governorate';
                  const props = { required, dir: lg.dir, className: 'input', placeholder: t(`admin.field.${f}`), 'aria-label': `${t(`admin.field.${f}`)} (${lg.label})`, value: form.text[key] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setForm({ ...form, text: { ...form.text, [key]: e.target.value } }) };
                  return multiline ? <textarea key={key} rows={2} {...props} /> : <input key={key} {...props} />;
                })}
              </fieldset>
            ))}
            <div>
              <label className="label" htmlFor="imgs">{t('admin.images')}</label>
              <textarea id="imgs" rows={3} dir="ltr" className="input font-mono text-xs" value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} placeholder="https://..." />
              <p className="mt-1 text-xs text-mute">{t('admin.imagesHint')}</p>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gold">{t('dest.prices')} (EGP, {t('demo.badge')})</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {catList.map((c) => {
                  const p = form.prices[c.id] ?? { price: 0, is_active: false };
                  return (
                    <div key={c.id} className="flex items-center gap-2 rounded-lg border border-line p-2">
                      <input type="checkbox" className="accent-[#D6B46A]" aria-label={`${l(c, 'name')} ${t('admin.active')}`} checked={p.is_active} onChange={(e) => setForm({ ...form, prices: { ...form.prices, [c.id]: { ...p, is_active: e.target.checked } } })} />
                      <span className="flex-1 text-sm">{l(c, 'name')}</span>
                      <input type="number" min={0} aria-label={`${l(c, 'name')} ${t('dest.prices')}`} className="input !w-24" value={p.price} onChange={(e) => setForm({ ...form, prices: { ...form.prices, [c.id]: { ...p, price: Number(e.target.value) } } })} />
                    </div>
                  );
                })}
              </div>
            </div>
            {err && <Notice kind="bad">{err}</Notice>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>{t('common.cancel')}</button><button className="btn-gold" disabled={busy}>{busy ? t('common.loading') : t('common.save')}</button></div>
          </form>
        </Modal>
      )}
      {overrideFor && <OverridesModal dest={overrideFor} onClose={() => setOverrideFor(null)} />}
    </div>
  );
}

function OverridesModal({ dest, onClose }: { dest: DestinationFull; onClose: () => void }) {
  const { t, l, date, num } = useI18n();
  const errText = useErrorText();
  const list = useAsync(() => repo.adminListOverrides(dest.id), [dest.id]);
  const [day, setDay] = useState(addDays(todayISO(), 1));
  const [mode, setMode] = useState<'closed' | 'capacity'>('closed');
  const [cap, setCap] = useState(50);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  async function add(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    try { await repo.adminSetOverride({ destination_id: dest.id, visit_date: day, capacity: mode === 'capacity' ? cap : null, is_closed: mode === 'closed', note }); setNote(''); list.reload(); } catch (x) { setErr(errText(x)); }
  }
  async function del(id: string) { try { await repo.adminDeleteOverride(id); list.reload(); } catch (x) { setErr(errText(x)); } }
  return (
    <Modal title={`${t('admin.availability')}: ${l(dest, 'name')}`} onClose={onClose}>
      <p className="mb-3 text-xs text-mute">{t('admin.availabilityHint', { n: num(dest.daily_capacity) })}</p>
      <form onSubmit={add} className="mb-4 grid gap-2 sm:grid-cols-2">
        <div><label className="label" htmlFor="od">{t('book.visitDate')}</label><input id="od" type="date" min={todayISO()} required className="input" value={day} onChange={(e) => setDay(e.target.value)} /></div>
        <div><label className="label" htmlFor="om">{t('admin.override')}</label><select id="om" className="input" value={mode} onChange={(e) => setMode(e.target.value as 'closed' | 'capacity')}><option value="closed">{t('book.closed')}</option><option value="capacity">{t('admin.capacity')}</option></select></div>
        {mode === 'capacity' && <div><label className="label" htmlFor="oc">{t('admin.capacity')}</label><input id="oc" type="number" min={0} className="input" value={cap} onChange={(e) => setCap(Number(e.target.value))} /></div>}
        <div className={mode === 'capacity' ? '' : 'sm:col-span-1'}><label className="label" htmlFor="on">{t('admin.note')}</label><input id="on" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <div className="sm:col-span-2"><button className="btn-gold">{t('admin.addOverride')}</button></div>
      </form>
      {err && <Notice kind="bad">{err}</Notice>}
      {list.loading ? <Spinner /> : (list.data ?? []).length === 0 ? <p className="text-sm text-mute">{t('admin.noOverrides')}</p> : (
        <ul className="divide-y divide-line text-sm">
          {(list.data ?? []).map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-2">
              <span>{date(o.visit_date, { dateStyle: 'medium' })} · {o.is_closed ? t('book.closed') : `${t('admin.capacity')} ${num(o.capacity ?? 0)}`}{o.note ? ` · ${o.note}` : ''}</span>
              <button className="text-bad hover:underline" onClick={() => del(o.id)}>{t('common.delete')}</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
