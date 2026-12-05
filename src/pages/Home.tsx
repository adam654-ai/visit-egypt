import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { DestinationCard } from '../components/DestinationCard';
import { ErrorState, Spinner } from '../components/States';
import { Img } from '../components/Img';

export default function Home() {
  const { t, l } = useI18n();
  const errText = useErrorText();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useAsync(() => repo.listDestinations(), []);
  const featured = (data ?? []).filter((d) => d.is_featured).slice(0, 6);
  const hero = (data ?? []).find((d) => d.slug === 'giza-pyramids') ?? data?.[0];

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line">
        <div className="absolute inset-0">
          <Img src={hero?.cover_image_url} alt="" className="h-full w-full opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/70 to-bg/30" />
        </div>
        <div className="relative mx-auto flex max-w-4xl flex-col items-center px-4 py-20 text-center sm:py-32">
          <p className="mb-3 text-xs uppercase tracking-[0.3em] text-gold2">{t('home.eyebrow')}</p>
          <h1 className="font-display text-4xl leading-tight sm:text-6xl">{t('app.tagline')}</h1>
          <p className="mt-4 max-w-xl text-mute">{t('home.sub')}</p>
          <form className="mt-8 flex w-full max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); nav(`/explore?q=${encodeURIComponent(q)}`); }}>
            <input className="input !py-3" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('home.searchPlaceholder')} aria-label={t('home.searchPlaceholder')} />
            <button className="btn-gold shrink-0" type="submit">{t('common.search')}</button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl">{t('home.featured')}</h2>
            <p className="text-sm text-mute">{t('home.featuredSub')}</p>
          </div>
          <Link to="/explore" className="text-sm text-gold hover:underline">{t('home.seeAll')} →</Link>
        </div>
        {loading ? <Spinner /> : error ? <ErrorState message={errText(error)} onRetry={reload} /> : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((d) => <DestinationCard key={d.id} dest={d} />)}</div>
        )}
      </section>

      <section className="border-y border-line bg-card/40">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 md:grid-cols-3">
          {(['1', '2', '3'] as const).map((n) => (
            <div key={n} className="text-center md:text-start">
              <div className="mb-2 font-display text-4xl text-gold2">0{n}</div>
              <h3 className="font-display text-xl">{t(`home.step${n}.title`)}</h3>
              <p className="mt-1 text-sm text-mute">{t(`home.step${n}.text`)}</p>
            </div>
          ))}
        </div>
      </section>

      {data && data.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14">
          <h2 className="mb-6 font-display text-3xl">{t('home.allDestinations')}</h2>
          <div className="flex flex-wrap gap-2">
            {data.map((d) => <Link key={d.id} to={`/destinations/${d.slug}`} className="chip border-line px-3 py-1.5 text-sm text-mute hover:border-gold hover:text-gold">{l(d, 'name')}</Link>)}
          </div>
        </section>
      )}
    </div>
  );
}
