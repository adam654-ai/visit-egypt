import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { DestinationCard } from '../components/DestinationCard';
import { EmptyState, ErrorState, Spinner } from '../components/States';
import { DESTINATION_CATEGORIES } from '../config/app';
import { activePrices } from '../services/bookingRules';

type Sort = 'featured' | 'name' | 'priceAsc' | 'priceDesc';

export default function Explore() {
  const { t, l } = useI18n();
  const errText = useErrorText();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') ?? '';
  const gov = sp.get('gov') ?? '';
  const cat = sp.get('cat') ?? '';
  const sort = (sp.get('sort') as Sort) ?? 'featured';
  const { data, loading, error, reload } = useAsync(() => repo.listDestinations(), []);

  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };

  const governorates = useMemo(() => {
    const m = new Map<string, object>();
    (data ?? []).forEach((d) => m.set(d.governorate_en, d));
    return [...m.entries()];
  }, [data]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const minPrice = (d: NonNullable<typeof data>[number]) => Math.min(...activePrices(d).map((p) => p.price), Infinity);
    const out = (data ?? []).filter((d) => {
      if (gov && d.governorate_en !== gov) return false;
      if (cat && d.category !== cat) return false;
      if (needle) {
        const hay = [d.name_en, d.name_ar, d.governorate_en, d.governorate_ar, d.description_en, d.description_ar].join(' ').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    out.sort((a, b) => {
      if (sort === 'name') return l(a, 'name').localeCompare(l(b, 'name'));
      if (sort === 'priceAsc') return minPrice(a) - minPrice(b);
      if (sort === 'priceDesc') return minPrice(b) - minPrice(a);
      return Number(b.is_featured) - Number(a.is_featured) || a.name_en.localeCompare(b.name_en);
    });
    return out;
  }, [data, q, gov, cat, sort, l]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="font-display text-4xl">{t('explore.title')}</h1>
      <p className="mb-6 text-mute">{t('explore.sub')}</p>

      <div className="card mb-8 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <label className="label" htmlFor="q">{t('common.search')}</label>
          <input id="q" className="input" value={q} onChange={(e) => set('q', e.target.value)} placeholder={t('home.searchPlaceholder')} />
        </div>
        <div>
          <label className="label" htmlFor="gov">{t('explore.governorate')}</label>
          <select id="gov" className="input" value={gov} onChange={(e) => set('gov', e.target.value)}>
            <option value="">{t('common.all')}</option>
            {governorates.map(([k, row]) => <option key={k} value={k}>{l(row, 'governorate')}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="cat">{t('explore.category')}</label>
          <select id="cat" className="input" value={cat} onChange={(e) => set('cat', e.target.value)}>
            <option value="">{t('common.all')}</option>
            {DESTINATION_CATEGORIES.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="sort">{t('explore.sort')}</label>
          <select id="sort" className="input" value={sort} onChange={(e) => set('sort', e.target.value)}>
            {(['featured', 'name', 'priceAsc', 'priceDesc'] as const).map((s) => <option key={s} value={s}>{t(`explore.sort.${s}`)}</option>)}
          </select>
        </div>
      </div>

      {loading ? <Spinner /> : error ? <ErrorState message={errText(error)} onRetry={reload} /> : list.length === 0 ? (
        <EmptyState title={t('explore.emptyTitle')} text={t('explore.emptyText')} action={<button className="btn-ghost" onClick={() => setSp({}, { replace: true })}>{t('explore.clear')}</button>} />
      ) : (
        <>
          <p className="mb-4 text-sm text-mute">{t('explore.count', { n: list.length })}</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list.map((d) => <DestinationCard key={d.id} dest={d} />)}</div>
        </>
      )}
    </div>
  );
}
