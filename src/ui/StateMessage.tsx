// Shared state message (UX-02): the three states of a view that has nothing to draw. `empty` (no values),
// `withheld` (values exist and are not shown, with the reason in the text), and `error` (a failure). It adds an
// icon and a frame; the words stay the caller's, and so do the role and the test id.
import type { HTMLAttributes, ReactNode } from 'react';
import { Icon } from './icons';
import './ui.css';

export type StateKind = 'empty' | 'withheld' | 'error';

export interface StateMessageProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'title'> {
  kind: StateKind;
  children: ReactNode;
  /** An optional visible title (a paragraph, not a heading, so the page's outline is unchanged). */
  title?: ReactNode;
}

export function StateMessage({ kind, children, title, className, ...rest }: StateMessageProps) {
  return (
    <div className={['state-message', `state-message--${kind}`, className].filter(Boolean).join(' ')} {...rest}>
      <Icon name={kind} className="state-message__icon" />
      <div className="state-message__body">
        {title && <p className="state-message__title">{title}</p>}
        <div className="state-message__text">{children}</div>
      </div>
    </div>
  );
}
