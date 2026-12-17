import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';

export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

/** Short confirmations ("Enregistré") shown bottom-right, gone after a few seconds. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  success(message: string): void {
    this.show('success', message);
  }
  error(message: string): void {
    this.show('error', message, 6000);
  }
  info(message: string): void {
    this.show('info', message);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private show(tone: ToastTone, message: string, ms = 3500): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list.slice(-3), { id, tone, message }]);
    setTimeout(() => this.dismiss(id), ms);
  }
}

@Component({
  selector: 'app-toaster',
  template: `
    <div
      class="pointer-events-none fixed inset-x-4 bottom-4 z-[1000] flex flex-col items-center gap-2 sm:inset-x-auto sm:end-6 sm:items-end"
      aria-live="polite"
    >
      @for (t of toasts.toasts(); track t.id) {
        <div
          class="ac-toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface px-4 py-3 text-body-sm text-foreground shadow-raised"
          [class.border-success]="t.tone === 'success'"
          [class.border-error]="t.tone === 'error'"
          [class.border-border-subtle]="t.tone === 'info'"
          [attr.role]="t.tone === 'error' ? 'alert' : 'status'"
        >
          <span
            class="mt-0.5 size-2 shrink-0 rounded-full"
            [class.bg-success]="t.tone === 'success'"
            [class.bg-error]="t.tone === 'error'"
            [class.bg-primary]="t.tone === 'info'"
          ></span>
          <p class="min-w-0 flex-1">{{ t.message }}</p>
          <button
            type="button"
            class="-m-1 rounded-md p-1 text-foreground-muted hover:text-foreground"
            aria-label="Fermer"
            (click)="toasts.dismiss(t.id)"
          >
            <svg
              viewBox="0 0 24 24"
              class="size-4"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Toaster {
  protected readonly toasts = inject(ToastService);
}
