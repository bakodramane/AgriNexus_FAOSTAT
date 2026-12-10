import type { Lang } from '../locales';
import { en, type Messages } from './en';
import { fr } from './fr';

export type { Messages };
export const MESSAGES: Readonly<Record<Lang, Messages>> = { en, fr };
export { en, fr };
