import { ValidatePanel } from '../Validate';
import { useI18n } from '../../context/I18nContext';

export default function AdminValidate() {
  const { t } = useI18n();
  return (<div><p className="mb-4 text-mute">{t('validate.sub')}</p><ValidatePanel /></div>);
}
