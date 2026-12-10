// Typed keys for t(): an unknown key is a compile error.
import 'i18next';
import type { en } from './messages/en';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
    returnNull: false;
  }
}
