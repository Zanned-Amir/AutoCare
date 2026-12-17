import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Icon } from './icon';

/** Footer of a paged list: "1–20 sur 134", and the page buttons when there are several pages. */
@Component({
  selector: 'app-pager',
  imports: [Icon],
  template: `
    <span class="tabular-nums">{{ range() }}</span>
    @if (page().totalPages > 1) {
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="ac-pager-button"
          aria-label="Page précédente"
          [disabled]="page().number === 0"
          (click)="go.emit(page().number - 1)"
        >
          <svg appIcon name="chevron-right" class="size-4 rotate-180"></svg>
        </button>
        <span class="tabular-nums">Page {{ page().number + 1 }} / {{ page().totalPages }}</span>
        <button
          type="button"
          class="ac-pager-button"
          aria-label="Page suivante"
          [disabled]="page().number + 1 >= page().totalPages"
          (click)="go.emit(page().number + 1)"
        >
          <svg appIcon name="chevron-right" class="size-4"></svg>
        </button>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex min-h-14 items-center justify-between gap-3 border-t border-border-subtle px-5 py-2.5 text-caption text-foreground-secondary',
    '[class.hidden]': '!page().totalElements',
  },
})
export class Pager {
  readonly page = input.required<{
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  }>();
  /** The page to show, from 0. */
  readonly go = output<number>();

  protected readonly range = computed(() => {
    const { size, number, totalElements } = this.page();
    const start = number * size + 1;
    return `${start}–${Math.min(start + size - 1, totalElements)} sur ${totalElements}`;
  });
}
