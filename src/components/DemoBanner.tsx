import { useI18n } from '../context/I18nContext';

export function DemoBanner() {
  const { t } = useI18n();
  return (
    <div className="border-b border-gold2/30 bg-gold/10 px-4 py-1.5 text-center text-xs text-gold">
      <strong className="font-semibold">{t('demo.badge')}</strong> · {t('demo.banner')}
    </div>
  );
}
