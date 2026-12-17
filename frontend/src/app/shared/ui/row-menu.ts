import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';

import { Icon } from './icon';

let nextId = 0;

/**
 * "⋯" button of a table row with the row's actions: project <button> and <a> items, with the
 * `danger` class for what removes or blocks. A native popover, so it is never cut by the table.
 */
@Component({
  selector: 'app-row-menu',
  imports: [Icon],
  template: `
    <button
      #trigger
      type="button"
      class="grid size-9 place-items-center rounded-lg text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
      [attr.aria-label]="label()"
      [attr.popovertarget]="id"
    >
      <svg appIcon name="more" class="size-5"></svg>
    </button>
    <div #panel popover class="ac-menu" [id]="id" (beforetoggle)="place($any($event).newState)">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block', '(click)': 'closeAfter($event.target)' },
})
export class RowMenu {
  readonly label = input('Actions');

  protected readonly id = `app-row-menu-${nextId++}`;
  private readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  /** The menu does not follow its row: scrolling closes it. */
  private readonly close = () => this.panel().nativeElement.hidePopover();

  constructor() {
    inject(DestroyRef).onDestroy(() => removeEventListener('scroll', this.close, true));
  }

  /** A choice was made: close, whatever it does. */
  protected closeAfter(target: EventTarget | null): void {
    if (this.panel().nativeElement.contains(target as Node)) this.close();
  }

  /** Under the button, or above it near the bottom of the window. */
  protected place(state: string): void {
    removeEventListener('scroll', this.close, true);
    if (state !== 'open') return;
    addEventListener('scroll', this.close, true);
    const button = this.trigger().nativeElement.getBoundingClientRect();
    const style = this.panel().nativeElement.style;
    const above = button.bottom > innerHeight - 220;
    style.top = above ? 'auto' : `${button.bottom + 4}px`;
    style.bottom = above ? `${innerHeight - button.top + 4}px` : 'auto';
    style.right = `${document.documentElement.clientWidth - button.right}px`;
  }
}
