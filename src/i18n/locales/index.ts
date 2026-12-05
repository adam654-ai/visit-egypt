import en from './en';
import ar from './ar';

/** Register every language dictionary here. Add `fr: fr` after creating fr.ts and adding it to config/languages.ts. */
export const dictionaries: Record<string, Record<string, string>> = { en, ar };
