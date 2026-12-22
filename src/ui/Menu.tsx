// Shared disclosure (UX-02), the WAI-ARIA Authoring Practices disclosure pattern: a button with
// aria-expanded and aria-controls shows or hides a panel. Enter and Space (the button's own behaviour)
// toggle it; Escape closes it and returns focus to the button. The panel element is always present, so
// aria-controls always points at something; its children render only while open.
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Button, type ButtonVariant } from './Button';
import './ui.css';

export interface MenuProps {
  label: ReactNode;
  children: ReactNode;
  variant?: ButtonVariant;
  /** Controlled state; leave both undefined for an uncontrolled menu that starts closed. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Id of the panel; defaults to a generated one. */
  panelId?: string;
  triggerTestId?: string;
  panelTestId?: string;
  className?: string;
  /** Close on a pointer press or a focus move outside the menu (a dropdown that should not stay open). */
  closeOnOutside?: boolean;
}

export function Menu({
  label,
  children,
  variant = 'quiet',
  open,
  onOpenChange,
  panelId,
  triggerTestId,
  panelTestId,
  className,
  closeOnOutside = false,
}: MenuProps) {
  const generated = useId();
  const id = panelId ?? generated;
  const [inner, setInner] = useState(false);
  const shown = open ?? inner;
  const trigger = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const set = (next: boolean) => {
    if (open === undefined) setInner(next);
    onOpenChange?.(next);
  };
  const setRef = useRef(set);
  useEffect(() => {
    setRef.current = set;
  });
  useEffect(() => {
    if (!closeOnOutside || !shown) return;
    const outside = (e: Event) => {
      if (e.target instanceof Node && !wrapper.current?.contains(e.target)) setRef.current(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [closeOnOutside, shown]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && shown) {
      e.stopPropagation();
      set(false);
      trigger.current?.focus();
    }
  };
  return (
    // The key handler only listens for Escape bubbling up from the button or the panel; the focusable
    // elements are the button and whatever the panel holds, so the wrapper itself is not interactive.
    <div ref={wrapper} className={className ? `menu ${className}` : 'menu'} onKeyDown={onKeyDown}>
      <Button
        ref={trigger}
        variant={variant}
        aria-expanded={shown}
        aria-controls={id}
        onClick={() => set(!shown)}
        data-testid={triggerTestId}
      >
        {label}
      </Button>
      <div id={id} className="menu__panel" data-testid={panelTestId}>
        {shown && children}
      </div>
    </div>
  );
}
