// Shared notice (UX-02): info, success, warning, or danger. Each carries an inline icon and a visible word as
// well as colour (WCAG 1.4.1); the icon is hidden from assistive technology and the word is read. The
// caller chooses the live-region role (role="alert" for something the reader must act on, role="status" for
// news), so a swap never changes how the message is announced.
import type { HTMLAttributes, ReactNode } from 'react';
import { useLang } from '@/i18n';
import { Icon } from './icons';
import './ui.css';

export type NoticeKind = 'info' | 'success' | 'warning' | 'danger';

export interface NoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  kind: NoticeKind;
  children: ReactNode;
  /** Buttons or links shown after the message. */
  actions?: ReactNode;
}

export function Notice({ kind, children, actions, className, ...rest }: NoticeProps) {
  const { t } = useLang();
  return (
    <div className={['notice', `notice--${kind}`, className].filter(Boolean).join(' ')} {...rest}>
      <Icon name={kind} className="notice__icon" />
      <strong className="notice__word">{t(`notice.${kind}`)}</strong>
      <div className="notice__body">{children}</div>
      {actions && <div className="notice__actions">{actions}</div>}
    </div>
  );
}
