import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/** On/off control for settings (taleb style); the thumb follows the reading direction. */
@Component({
  selector: 'app-switch',
  template: `
    <button
      type="button"
      role="switch"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="label() || null"
      [disabled]="disabled()"
      class="inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50"
      [class.bg-primary]="checked()"
      [class.bg-border]="!checked()"
      (click)="checked.set(!checked())"
    >
      <span
        class="block size-5 rounded-full bg-surface shadow-sm transition-transform"
        [class]="checked() ? 'translate-x-5 rtl:-translate-x-5' : ''"
      ></span>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
})
export class Switch {
  readonly checked = model(false);
  readonly disabled = input(false);
  /** Accessible name when no visible label points at the switch. */
  readonly label = input('');
}
