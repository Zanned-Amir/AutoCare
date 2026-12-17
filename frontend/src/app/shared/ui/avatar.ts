import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Initials of a person or a company, in front of their name in a list. */
@Component({
  selector: 'app-avatar',
  template: '{{ initials() }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'grid size-9 shrink-0 place-items-center rounded-full bg-primary-subtle text-caption font-semibold text-primary select-none',
    'aria-hidden': 'true',
  },
})
export class Avatar {
  readonly name = input<string | null>('');

  protected readonly initials = computed(() => {
    const [first = '?', second] = (this.name() ?? '').trim().split(/\s+/).filter(Boolean);
    return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase();
  });
}
