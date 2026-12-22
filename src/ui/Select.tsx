// Shared select (UX-02): a native <select> with the design-system look, so it keeps its keyboard and
// assistive-technology behaviour. The label stays with the caller (a <label> or aria-label).
import { forwardRef, type SelectHTMLAttributes } from 'react';
import './ui.css';

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ className, ...rest }, ref) {
  return <select ref={ref} className={className ? `select ${className}` : 'select'} {...rest} />;
});
