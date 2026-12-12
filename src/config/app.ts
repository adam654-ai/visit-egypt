/** App-level constants (non-secret, non-business-data). */
export const APP_NAME = 'Visit Egypt';
export const DATE_PICKER_DAYS = 60; // how many days ahead the booking date picker shows
export const DESTINATION_CATEGORIES = ['archaeological_site', 'museum', 'temple', 'historical_landmark', 'cultural'] as const;
export const ROLES = ['customer', 'staff', 'admin'] as const;
export const LOW_AVAILABILITY_THRESHOLD = 20;
export const WALLET_PROVIDERS = ['Vodafone Cash', 'Orange Cash', 'Etisalat Cash', 'WE Pay'] as const;
export const EGYPT_MOBILE_RE = /^01[0125][0-9]{8}$/;
