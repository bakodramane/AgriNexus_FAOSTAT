// Shared badge (UX-02): a neutral outline for an observation's status or flag letters. It never carries a
// state colour, so a flag does not read as good or bad; its text is the caller's, verbatim.
import type { HTMLAttributes } from 'react';
import './ui.css';

export function Badge({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={className ? `badge ${className}` : 'badge'} {...rest} />;
}
