import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * AutoCare TN logo: a "C" drawn as a gauge, with the needle and the end mark in signal amber.
 * Same drawing as public/brand/*.svg and the mobile apps. `theme="white"` for dark surfaces.
 */
@Component({
  selector: 'app-logo',
  template: `
    <span class="inline-flex items-center gap-1.5">
      <svg viewBox="0 0 64 64" fill="none" [class]="markClass()" aria-hidden="true">
        <path
          d="M44.7 17.9A19 19 0 1 0 44.7 46.1"
          [attr.stroke]="theme() === 'white' ? '#ffffff' : 'var(--color-primary)'"
          stroke-width="7.5"
          stroke-linecap="round"
        />
        <path
          d="M32 32 42.6 25.4"
          stroke="var(--color-accent)"
          stroke-width="5.5"
          stroke-linecap="round"
        />
        <circle cx="32" cy="32" r="5" fill="var(--color-accent)" />
        <circle cx="51.5" cy="32" r="2.6" fill="var(--color-accent)" />
      </svg>
      @if (variant() === 'lockup') {
        <span [class]="wordClass()">
          <span [class]="theme() === 'white' ? 'text-white' : 'text-foreground'">Auto</span
          ><span [class]="theme() === 'white' ? 'text-accent' : 'text-primary'">Care</span>
        </span>
      }
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': '"AutoCare TN"', class: 'inline-flex' },
})
export class Logo {
  readonly variant = input<'lockup' | 'icon'>('lockup');
  readonly theme = input<'default' | 'white'>('default');
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  protected readonly markClass = computed(
    () => ({ sm: 'h-7 w-auto', md: 'h-9 w-auto', lg: 'h-12 w-auto' })[this.size()],
  );
  protected readonly wordClass = computed(
    () =>
      'font-heading font-bold tracking-tight ' +
      { sm: 'text-[19px]', md: 'text-[24px]', lg: 'text-[32px]' }[this.size()],
  );
}
