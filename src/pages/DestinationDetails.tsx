import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { repo } from '../data';
import { useAsync } from '../hooks/useAsync';
import { useErrorText } from '../hooks/useErrorText';
import { useI18n } from '../context/I18nContext';
import { useAuth } from '../context/AuthContext';
import { Img } from '../components/Img';
import { EmptyState, ErrorState, Notice, Spinner } from '../components/States';
import { activePrices } from '../services/bookingRules';
import { addDays, todayISO } from '../utils/date';
import { LOW_AVAILABILITY_THRESHOLD } from '../config/app';

export default function DestinationDetails() {
  const { slug = '' } = useParams();
  const { t, l, money, date, num } = useI18n();
  const { profile } = useAuth();
  const errText = useErrorText();
  const { data: dest, loading, error, reload } = useAsync(() => repo.getDestination(slug), [slug]);
  const [active, setActive] = useState(0);

  const avail = useAsync(async () => (dest ? repo.getAvailability(dest.id, todayISO(), addDays(todayISO(), 13)) : []), [dest?.id]);
  const reviews = useAsync(async () => (dest ? repo.listReviews(dest.id) : []), [dest?.id]);

  if (loading) return <Spinner />;
  if (error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorState message={errText(error)} onRetry={reload} /></div>;
  if (!dest || !dest.is_active) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState title={t('dest.notFound')} action={<Link className="btn-gold" to="/explore">{t('nav.explore')}</Link>} /></div>;

  const images = dest.images.length ? dest.images : [{ id: 'x', image_url: dest.cover_image_url ?? '', alt_en: dest.name_en, alt_ar: dest.name_ar }];
  const cur = images[Math.min(active, images.length - 1)];
  const prices = activePrices(dest);
  const rating = reviews.data && reviews.data.length ? reviews.data.reduce((s, r) => s + r.rating, 0) / reviews.data.length : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav className="mb-4 text-sm text-mute"><Link to="/explore" className="hover:text-gold">{t('nav.explore')}</Link> / <span className="text-ink">{l(dest, 'name')}</span></nav>
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="card overflow-hidden">
            <Img src={cur.image_url} alt={l(cur, 'alt') || l(dest, 'name')} className="aspect-[16/10] w-full" />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {images.map((im, i) => (
                <button key={im.id} onClick={() => setActive(i)} aria-label={`${i + 1}`} className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border ${i === active ? 'border-gold' : 'border-line opacity-70 hover:opacity-100'}`}>
                  <Img src={im.image_url} alt={l(dest, 'name')} className="h-full w-full" />
                </button>
              ))}
            </div>
          )}
          <h2 className="mt-8 font-display text-2xl">{t('dest.about')}</h2>
          <p className="mt-2 leading-relaxed text-mute">{l(dest, 'description')}</p>
          {l(dest, 'history') && <><h3 className="mt-6 font-display text-xl">{t('dest.history')}</h3><p className="mt-2 leading-relaxed text-mute">{l(dest, 'history')}</p></>}

          <h3 className="mt-8 font-display text-xl">{t('dest.visitingInfo')}</h3>
          <div className="card mt-2 space-y-2 p-4 text-sm">
            {l(dest, 'location') && <p><span className="text-gold2">{t('dest.location')}:</span> {l(dest, 'location')}</p>}
            <p><span className="text-gold2">{t('explore.governorate')}:</span> {l(dest, 'governorate')}</p>
            <p><span className="text-gold2">{t('explore.category')}:</span> {t(`category.${dest.category}`)}</p>
            {l(dest, 'visiting_info') && <p className="text-mute">{l(dest, 'visiting_info')}</p>}
          </div>

          <h3 className="mt-8 font-display text-xl">{t('dest.reviews')} {rating !== null && <span className="text-base text-gold">★ {rating.toFixed(1)}</span>}</h3>
          <ReviewsSection destId={dest.id} loggedIn={!!profile} data={reviews.data ?? []} loading={reviews.loading} onChanged={reviews.reload} />
        </div>

        <aside className="lg:col-span-2">
          <div className="card sticky top-24 space-y-5 p-5">
            <div>
              <span className="chip border-gold/40 text-gold">{t(`category.${dest.category}`)}</span>
              <h1 className="mt-2 font-display text-3xl">{l(dest, 'name')}</h1>
              <p className="text-sm text-mute">{l(dest, 'governorate')}</p>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gold">{t('dest.prices')}</h3>
              {prices.length === 0 ? <p className="text-sm text-mute">{t('dest.noPrices')}</p> : (
                <ul className="divide-y divide-line text-sm">
                  {prices.map((p) => <li key={p.id} className="flex items-center justify-between py-2"><span>{l(p.category, 'name')}</span><span className="font-semibold text-gold">{money(p.price, p.currency)}</span></li>)}
                </ul>
              )}
              <p className="mt-2 text-xs text-mute">{t('demo.priceNote')}</p>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gold">{t('dest.availableDates')}</h3>
              {avail.loading ? <Spinner /> : (
                <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
                  {(avail.data ?? []).map((a) => {
                    const closed = a.capacity === 0;
                    const full = !closed && a.remaining === 0;
                    return (
                      <div key={a.visit_date} className={`rounded-lg border px-1 py-1.5 ${closed || full ? 'border-line text-mute/60' : a.remaining <= LOW_AVAILABILITY_THRESHOLD ? 'border-warn/40 text-warn' : 'border-ok/30 text-ok'}`}>
                        <div className="font-medium">{date(a.visit_date, { day: 'numeric', month: 'short' })}</div>
                        <div className="opacity-80">{closed ? t('book.closed') : full ? t('book.soldOut') : t('book.left', { n: num(a.remaining) })}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <Link to={`/book/${dest.slug}`} className="btn-gold w-full">{t('dest.bookNow')}</Link>
            <Notice kind="info">{t('demo.bookNote')}</Notice>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ReviewsSection({ destId, loggedIn, data, loading, onChanged }: { destId: string; loggedIn: boolean; data: { id: string; rating: number; title: string | null; comment: string | null; author: string; created_at: string }[]; loading: boolean; onChanged: () => void }) {
  const { t, date } = useI18n();
  const errText = useErrorText();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await repo.addReview({ destination_id: destId, rating, comment: comment.trim() || undefined }); setComment(''); onChanged(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }
  return (
    <div className="mt-2 space-y-3">
      {loading ? <Spinner /> : data.length === 0 ? <p className="text-sm text-mute">{t('dest.noReviews')}</p> : data.map((r) => (
        <div key={r.id} className="card p-4 text-sm">
          <div className="flex items-center justify-between"><span className="font-medium">{r.author}</span><span className="text-gold">{'★'.repeat(r.rating)}<span className="text-line">{'★'.repeat(5 - r.rating)}</span></span></div>
          {r.comment && <p className="mt-1 text-mute">{r.comment}</p>}
          <p className="mt-1 text-xs text-mute/70">{date(r.created_at.slice(0, 10))}</p>
        </div>
      ))}
      {loggedIn ? (
        <form onSubmit={submit} className="card space-y-3 p-4">
          <div>
            <label className="label" htmlFor="rating">{t('dest.rating')}</label>
            <select id="rating" className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</select>
          </div>
          <div>
            <label className="label" htmlFor="comment">{t('dest.comment')}</label>
            <textarea id="comment" className="input" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
          </div>
          {err && <p className="text-sm text-bad">{err}</p>}
          <button className="btn-ghost" disabled={busy}>{t('dest.postReview')}</button>
        </form>
      ) : <p className="text-sm text-mute"><Link to="/login" className="text-gold hover:underline">{t('nav.signIn')}</Link> {t('dest.signInToReview')}</p>}
    </div>
  );
}
