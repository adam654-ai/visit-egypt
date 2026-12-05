import { useI18n } from '../context/I18nContext';
import { errorCode } from './useAsync';

/** Turns any thrown error into a translated message. */
export function useErrorText() {
  const { t } = useI18n();
  return (e: unknown): string => {
    const { code, message, params } = errorCode(e);
    const key = `err.${code}`;
    const s = t(key, params);
    return s === key ? message : s;
  };
}
