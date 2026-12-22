// Small pieces the panels share.
import { clsx } from 'clsx';
import type { ComponentProps, ReactNode } from 'react';

export const number = (x: number, digits?: number) => x.toLocaleString('pt-BR', digits === undefined ? { maximumFractionDigits: 4 } : { minimumFractionDigits: digits, maximumFractionDigits: digits });

// the key next to a control that has a shortcut
export const Kbd = ({ children, solid }: { children: ReactNode; solid?: boolean }) => (
  <kbd className={clsx('rounded-sm border px-1.5 font-mono text-xs max-[1600px]:hidden', solid ? 'border-current' : 'border-line text-muted')}>{children}</kbd>
);

// one of a few: blue is the chosen one
export const Choice = ({ on, className, ...props }: ComponentProps<'button'> & { on: boolean }) => (
  <button type="button" aria-pressed={on} className={clsx('h-7 rounded-md px-2.5', on ? 'bg-edit-bg text-text' : 'text-muted enabled:hover:bg-hover enabled:hover:text-text', className)} {...props} />
);

export const barButton = 'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-muted enabled:hover:bg-hover enabled:hover:text-text';
