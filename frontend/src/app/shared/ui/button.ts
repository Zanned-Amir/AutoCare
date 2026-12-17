import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '@shared/utils/cn';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/** Taleb-style buttons: 12px corners, flat fills, a soft ring on keyboard focus. */
const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover disabled:bg-graphite-200 disabled:text-foreground-muted',
  accent:
    'bg-accent text-accent-foreground hover:bg-accent-hover disabled:bg-graphite-200 disabled:text-foreground-muted',
  secondary:
    'border border-border bg-surface text-foreground hover:bg-background-subtle disabled:border-transparent disabled:bg-graphite-200 disabled:text-foreground-muted',
  ghost: 'bg-transparent text-primary hover:bg-background-subtle disabled:text-foreground-muted',
  danger:
    'bg-error text-white hover:opacity-90 disabled:bg-graphite-200 disabled:text-foreground-muted',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[14px]',
  md: 'h-11 px-5',
  lg: 'h-[52px] px-8',
};

@Component({
  // Attribute selector so native <button>/<a> semantics (type, href, disabled) stay intact.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'button[appButton], a[appButton]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');

  protected readonly classes = computed(() =>
    cn(
      'inline-flex items-center justify-center gap-2 rounded-xl text-button whitespace-nowrap transition-[color,background-color,box-shadow]',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-60',
      variants[this.variant()],
      sizes[this.size()],
    ),
  );
}
