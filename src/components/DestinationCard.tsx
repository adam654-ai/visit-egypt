import { Link } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';
import type { DestinationFull } from '../types';
import { Img } from './Img';
import { activePrices } from '../services/bookingRules';

export function DestinationCard({ dest }: { dest: DestinationFull }) {
  const { t, l, money } = useI18n();
  const prices = activePrices(dest).map((p) => p.price);
  const from = prices.length ? Math.min(...prices) : null;
  return (
    <Link to={`/destinations/${dest.slug}`} className="card group block overflow-hidden transition hover:-translate-y-0.5 hover:border-gold/60">
      <div className="relative aspect-[4/3] overflow-hidden">
        <Img src={dest.cover_image_url ?? dest.images[0]?.image_url} alt={l(dest, 'name')} className="h-full w-full transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg/90 to-transparent p-3">
          <span className="chip border-gold/50 bg-bg/60 text-gold">{t(`category.${dest.category}`)}</span>
        </div>
      </div>
      <div className="space-y-1 p-4">
        <h3 className="font-display text-xl leading-tight">{l(dest, 'name')}</h3>
        <p className="text-xs text-mute">{l(dest, 'governorate')}</p>
        <p className="line-clamp-2 text-sm text-mute">{l(dest, 'description')}</p>
        <div className="flex items-center justify-between pt-2 text-sm">
          {from !== null ? <span className="text-gold">{t('common.from')} {money(from)}</span> : <span />}
          <span className="text-gold2 group-hover:text-gold">{t('common.view')} →</span>
        </div>
      </div>
    </Link>
  );
}
