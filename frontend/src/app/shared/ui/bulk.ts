import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  computed,
  effect,
  input,
  output,
  signal,
  type Signal,
  untracked,
} from '@angular/core';

import { problemMessage } from '@core/api/api';

import { Icon } from './icon';

/**
 * Ticked rows of a backoffice table (Taleb-style bulk selection). Selection belongs to the rows
 * on screen: another page or filter drops the ids that are no longer listed. Rows that
 * `selectable` refuses (your own account, a revoked key…) have a disabled box.
 */
export class Selection<T> {
  private readonly ids = signal<ReadonlySet<string>>(new Set());

  constructor(
    private readonly rows: () => readonly T[],
    private readonly idOf: (row: T) => string,
    private readonly selectable: (row: T) => boolean = () => true,
  ) {
    effect(() => {
      const listed = new Set(this.rows().map(this.idOf));
      untracked(() => {
        const kept = [...this.ids()].filter((id) => listed.has(id));
        if (kept.length !== this.ids().size) this.ids.set(new Set(kept));
      });
    });
  }

  private readonly candidates = computed(() => this.rows().filter((row) => this.selectable(row)));
  /** Ticked rows, in table order. */
  readonly items = computed(() => {
    const ids = this.ids();
    return this.candidates().filter((row) => ids.has(this.idOf(row)));
  });
  readonly count = computed(() => this.items().length);
  readonly all = computed(
    () => this.candidates().length > 0 && this.count() === this.candidates().length,
  );
  readonly some = computed(() => this.count() > 0 && !this.all());
  readonly empty = computed(() => this.candidates().length === 0);

  canSelect(row: T): boolean {
    return this.selectable(row);
  }

  has(row: T): boolean {
    return this.ids().has(this.idOf(row));
  }

  toggle(row: T, on: boolean): void {
    const next = new Set(this.ids());
    if (on) next.add(this.idOf(row));
    else next.delete(this.idOf(row));
    this.ids.set(next);
  }

  toggleAll(on: boolean): void {
    this.ids.set(on ? new Set(this.candidates().map(this.idOf)) : new Set());
  }

  clear(): void {
    this.ids.set(new Set());
  }
}

/** Create in a field initializer (needs an injection context for its effect). */
export function injectSelection<T>(
  rows: () => readonly T[] | undefined,
  idOf: (row: T) => string,
  selectable?: (row: T) => boolean,
): Selection<T> {
  return new Selection<T>(() => rows() ?? [], idOf, selectable);
}

/** What the checkbox directives need from a Selection, whatever its row type. */
export interface SelectionControl {
  readonly all: Signal<boolean>;
  readonly some: Signal<boolean>;
  readonly empty: Signal<boolean>;
  toggleAll(on: boolean): void;
  has(row: unknown): boolean;
  canSelect(row: unknown): boolean;
  toggle(row: unknown, on: boolean): void;
}

/** Header box: ticks every selectable row of the page, shows a dash when only some are ticked. */
@Directive({
  selector: 'input[appCheckAll]',
  host: {
    type: 'checkbox',
    class: 'ac-check',
    'aria-label': 'Tout sélectionner sur cette page',
    '[checked]': 'appCheckAll().all()',
    '[indeterminate]': 'appCheckAll().some()',
    '[disabled]': 'appCheckAll().empty()',
    '(change)': 'appCheckAll().toggleAll($any($event.target).checked)',
  },
})
export class CheckAll {
  readonly appCheckAll = input.required<SelectionControl>();
}

/** Box of one row. */
@Directive({
  selector: 'input[appCheckRow]',
  host: {
    type: 'checkbox',
    class: 'ac-check',
    '[attr.aria-label]': '"Sélectionner " + (label() || "cette ligne")',
    '[checked]': 'appCheckRow().has(row())',
    '[disabled]': '!appCheckRow().canSelect(row())',
    '(change)': 'appCheckRow().toggle(row(), $any($event.target).checked)',
  },
})
export class CheckRow {
  readonly appCheckRow = input.required<SelectionControl>();
  readonly row = input.required<unknown>();
  readonly label = input<string | null | undefined>('cette ligne');
}

/**
 * Floating bar while rows are ticked: how many, "Effacer", and the actions (project
 * `<button class="ac-bulk-button">`, add `danger` for what removes or blocks).
 */
@Component({
  selector: 'app-bulk-bar',
  imports: [Icon],
  template: `
    @if (count() > 0) {
      <div
        role="region"
        [attr.aria-label]="label()"
        class="ac-bulk-in mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-primary px-4 py-2.5 text-primary-foreground shadow-xl"
      >
        <span
          class="grid h-7 min-w-7 place-items-center rounded-full bg-accent px-2 text-caption font-bold text-accent-foreground tabular-nums"
          >{{ count() }}</span
        >
        <span class="text-body-sm font-semibold">{{ label() }}</span>
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-caption font-semibold opacity-80 hover:bg-white/10 hover:opacity-100"
          (click)="cleared.emit()"
        >
          <svg appIcon name="x" class="size-3.5"></svg>
          Effacer
        </button>
        <div class="ms-auto flex flex-wrap items-center gap-2"><ng-content /></div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none sticky bottom-3 z-20 mt-4 block [&>*]:pointer-events-auto' },
})
export class BulkBar {
  readonly count = input.required<number>();
  readonly cleared = output<void>();
  protected readonly label = computed(() =>
    this.count() === 1 ? '1 sélectionné' : `${this.count()} sélectionnés`,
  );
}

export interface BulkResult {
  done: number;
  failed: number;
  /** First server message, to show why some rows failed. */
  error: string | null;
}

/** Runs `action` for each item, one after another, and counts failures instead of stopping. */
export async function runBulk<T>(
  items: readonly T[],
  action: (item: T) => Promise<unknown>,
): Promise<BulkResult> {
  const result: BulkResult = { done: 0, failed: 0, error: null };
  for (const item of items) {
    try {
      await action(item);
      result.done++;
    } catch (error: unknown) {
      result.failed++;
      result.error ??= problemMessage(error, 'Action impossible');
    }
  }
  return result;
}

/** "3 comptes suspendus." or "3 comptes suspendus sur 5. 2 échecs : <raison>". */
export function bulkMessage(
  result: BulkResult,
  what: (n: number) => string,
): { tone: 'success' | 'error'; text: string } {
  const total = result.done + result.failed;
  if (!result.failed) return { tone: 'success', text: `${what(result.done)}.` };
  return {
    tone: 'error',
    text: `${what(result.done)} sur ${total}. ${result.failed} échec${
      result.failed > 1 ? 's' : ''
    } : ${result.error ?? 'action impossible'}`,
  };
}

/**
 * Runs one bulk action at a time for a page: `busy` disables the bar, `notice` reports the
 * outcome, and the selection is cleared once done.
 */
export class BulkRunner {
  readonly busy = signal(false);
  readonly notice = signal<{ tone: 'success' | 'error'; text: string } | null>(null);

  async run<T>(
    selection: Selection<T>,
    items: readonly T[],
    action: (item: T) => Promise<unknown>,
    what: (n: number) => string,
  ): Promise<void> {
    this.busy.set(true);
    this.notice.set(null);
    const result = await runBulk(items, action);
    this.busy.set(false);
    this.notice.set(bulkMessage(result, what));
    selection.clear();
  }
}

/** Outcome line of the last bulk action, with a close button. */
@Component({
  selector: 'app-bulk-notice',
  imports: [Icon],
  template: `
    @if (runner().notice(); as notice) {
      <p
        role="status"
        class="mb-4 flex items-start gap-2 rounded-2xl px-4 py-3 text-body-sm"
        [class]="
          notice.tone === 'success'
            ? 'bg-success-subtle text-success'
            : 'bg-error-subtle text-error'
        "
      >
        <span class="flex-1">{{ notice.text }}</span>
        <button
          type="button"
          class="-m-1 grid size-6 shrink-0 place-items-center rounded-md opacity-70 hover:opacity-100"
          aria-label="Fermer"
          (click)="runner().notice.set(null)"
        >
          <svg appIcon name="x" class="size-4"></svg>
        </button>
      </p>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BulkNotice {
  readonly runner = input.required<BulkRunner>();
}

/** "1 compte", "3 comptes". */
export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n > 1 ? many : word}`;
}
