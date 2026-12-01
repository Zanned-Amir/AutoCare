import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

interface TurnstileApi {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let scriptLoading: Promise<TurnstileApi> | null = null;

/** Loads Cloudflare's script once for the whole app. */
function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  scriptLoading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile missing'));
    script.onerror = () => {
      scriptLoading = null;
      reject(new Error('Turnstile script failed to load'));
    };
    document.head.appendChild(script);
  });
  return scriptLoading;
}

/**
 * Cloudflare Turnstile anti-robot check. Emits a one-time token (null when it expires or
 * fails); call reset() after a failed submit, since a token works only once.
 */
@Component({
  selector: 'app-turnstile-widget',
  template: `
    <div #host class="min-h-16.5"></div>
    @if (loadError()) {
      <p role="alert" class="text-body-sm text-error">
        La vérification anti-robot n'a pas pu se charger. Rechargez la page.
      </p>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TurnstileWidget {
  readonly siteKey = input.required<string>();
  readonly tokenChange = output<string | null>();

  protected readonly loadError = signal(false);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private api: TurnstileApi | null = null;
  private widgetId: string | null = null;

  constructor() {
    effect(() => {
      const siteKey = this.siteKey();
      const element = this.host().nativeElement;
      loadTurnstile()
        .then((api) => {
          this.remove();
          this.api = api;
          this.widgetId = api.render(element, {
            sitekey: siteKey,
            language: 'fr',
            theme: 'auto',
            callback: (token: string) => this.tokenChange.emit(token),
            'expired-callback': () => this.tokenChange.emit(null),
            'error-callback': () => this.tokenChange.emit(null),
          });
        })
        .catch(() => this.loadError.set(true));
    });
    inject(DestroyRef).onDestroy(() => this.remove());
  }

  reset(): void {
    this.tokenChange.emit(null);
    if (this.api && this.widgetId) {
      this.api.reset(this.widgetId);
    }
  }

  private remove(): void {
    if (this.api && this.widgetId) {
      this.api.remove(this.widgetId);
      this.widgetId = null;
    }
  }
}
