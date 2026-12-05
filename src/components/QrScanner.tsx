import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { useI18n } from '../context/I18nContext';

/** Camera scanner + image-file scanner. Calls onCode with the decoded text. */
export function QrScanner({ onCode }: { onCode: (code: string) => void }) {
  const { t } = useI18n();
  const regionId = 'qr-region';
  const scanner = useRef<Html5Qrcode | null>(null);
  const [running, setRunning] = useState(false);
  const [err, setErr] = useState('');
  const cb = useRef(onCode);
  cb.current = onCode;

  async function stop() {
    const s = scanner.current;
    if (s && running) { try { await s.stop(); } catch { /* ignore */ } }
    setRunning(false);
  }
  async function start() {
    setErr('');
    try {
      scanner.current = scanner.current ?? new Html5Qrcode(regionId);
      await scanner.current.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, (text) => { cb.current(text); }, () => undefined);
      setRunning(true);
    } catch {
      setErr(t('validate.cameraError'));
    }
  }
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErr('');
    try {
      await stop();
      const s = scanner.current ?? new Html5Qrcode(regionId);
      scanner.current = s;
      const text = await s.scanFile(f, false);
      cb.current(text);
    } catch {
      setErr(t('validate.imageError'));
    }
  }
  useEffect(() => () => { const s = scanner.current; if (s) { s.stop().catch(() => undefined); } }, []);

  return (
    <div className="space-y-3">
      <div id={regionId} className={`overflow-hidden rounded-lg border border-line bg-bg ${running ? 'min-h-[260px]' : 'hidden'}`} />
      <div className="flex flex-wrap gap-2">
        {!running ? <button type="button" className="btn-gold" onClick={start}>{t('validate.startCamera')}</button> : <button type="button" className="btn-ghost" onClick={stop}>{t('validate.stopCamera')}</button>}
        <label className="btn-ghost cursor-pointer">
          {t('validate.scanImage')}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
      </div>
      {err && <p className="text-sm text-bad" role="alert">{err}</p>}
    </div>
  );
}
