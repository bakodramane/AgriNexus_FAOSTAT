// Shared button (UX-02): primary (--brand), secondary (outline), and quiet (text). `pressed` makes it a
// toggle: it sets aria-pressed, and the UX-01 pressed rule in app.css adds the brand fill, the check mark, and
// the heavier weight (Highlight under forced colours). The target is at least 44 px tall.
import { type ButtonHTMLAttributes, forwardRef } from 'react';
import './ui.css';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> {
  variant?: ButtonVariant;
  /** Toggle mode: true or false sets aria-pressed; leave undefined for an ordinary button. */
  pressed?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', pressed, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={['btn', `btn--${variant}`, className].filter(Boolean).join(' ')}
      aria-pressed={pressed}
      {...rest}
    />
  );
});
