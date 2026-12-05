import { useEffect, useState } from 'react';
import { qrDataUrl } from '../services/qr';
import { useI18n } from '../context/I18nContext';

export function QRImage({ code, size = 240, dim = false }: { code: string; size?: number; dim?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const { t } = useI18n();
  useEffect(() => { let c = false; qrDataUrl(code, size * 2).then((u) => { if (!c) setUrl(u); }); return () => { c = true; }; }, [code, size]);
  if (!url) return <div style={{ width: size, height: size }} className="animate-pulse rounded-lg bg-elevated" />;
  return <img src={url} width={size} height={size} alt={t('ticket.qrAlt')} className={`rounded-lg bg-white p-1 ${dim ? 'opacity-30 grayscale' : ''}`} />;
}
