import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import { cn } from '@shared/utils/cn';

/** Filter chip (taleb CountChip): pill with a thin border; selected = petrol fill. */
export function chipClass(selected: boolean, extra = ''): string {
  return cn(
    'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-body-sm font-semibold whitespace-nowrap transition-colors select-none',
    selected
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-surface text-foreground-secondary hover:border-primary hover:text-primary',
    extra,
  );
}

/** Count inside a chip: white tint on the selected one. */
export function chipCountClass(selected: boolean): string {
  return cn(
    '-mr-1.5 rounded-full px-2 py-0.5 text-caption tabular-nums',
    selected ? 'bg-white/20 text-primary-foreground' : 'bg-surface-muted text-foreground-secondary',
  );
}

export interface SegmentOption<T> {
  value: T;
  label: string;
}

/** Segmented control: a bordered box as high as the other list controls, the choice filled. */
@Component({
  selector: 'app-segmented',
  template: `
    <div
      role="radiogroup"
      [attr.aria-label]="label()"
      class="flex h-10 rounded-xl border border-border bg-surface p-[3px]"
    >
      @for (option of options(); track option.label) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="option.value === value()"
          [class]="segmentClass(option.value === value())"
          (click)="value.set(option.value)"
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Segmented<T> {
  readonly options = input.required<SegmentOption<T>[]>();
  readonly value = model.required<T>();
  readonly label = input('');

  protected segmentClass(active: boolean): string {
    return cn(
      'flex-1 rounded-[9px] px-3.5 text-body-sm font-semibold whitespace-nowrap transition-colors',
      active
        ? 'bg-primary text-primary-foreground'
        : 'text-foreground-secondary hover:text-foreground',
    );
  }
}
