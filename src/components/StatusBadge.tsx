import { useI18n } from '../context/I18nContext';
import { TICKET_STATUS_STYLES } from '../services/bookingRules';
import type { TicketStatus } from '../types';

export function StatusBadge({ status }: { status: TicketStatus }) {
  const { t } = useI18n();
  return <span className={`chip ${TICKET_STATUS_STYLES[status]}`}>{t(`status.${status}`)}</span>;
}
