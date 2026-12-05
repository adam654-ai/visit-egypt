import QRCode from 'qrcode';

/** The QR holds ONLY the ticket code: no names, no prices, nothing personal. */
export function qrDataUrl(ticketCode: string, size = 320): Promise<string> {
  return QRCode.toDataURL(ticketCode, { width: size, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0D0D0D', light: '#FFFFFF' } });
}
