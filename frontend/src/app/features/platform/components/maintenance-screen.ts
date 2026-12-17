import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Icon, Logo } from '@shared/ui';
import { GeneralSettings } from '../platform.types';

/** Full page shown to visitors while an admin has turned maintenance mode on. */
@Component({
  selector: 'app-maintenance-screen',
  imports: [Icon, Logo],
  template: `
    <main class="grid min-h-dvh place-items-center bg-background-subtle px-6 py-12">
      <div class="flex max-w-md flex-col items-center text-center">
        <app-logo />
        <span
          class="mt-10 grid size-16 place-items-center rounded-2xl bg-accent/20 text-accent-text"
        >
          <svg appIcon name="wrench" class="size-8"></svg>
        </span>
        <h1 class="mt-6 text-h2 text-foreground">Maintenance en cours</h1>
        <p class="mt-3 text-body text-foreground-secondary">
          {{ message() || 'Nous améliorons AutoCare. Le site revient dans quelques minutes.' }}
        </p>
        @if (general(); as g) {
          @if (g.contactEmail || g.contactPhone) {
            <p class="mt-6 text-body-sm text-foreground-muted">
              Une urgence ?
              @if (g.contactPhone) {
                <a class="text-primary hover:underline" [href]="'tel:' + g.contactPhone">{{
                  g.contactPhone
                }}</a>
              }
              @if (g.contactPhone && g.contactEmail) {
                ·
              }
              @if (g.contactEmail) {
                <a class="text-primary hover:underline" [href]="'mailto:' + g.contactEmail">{{
                  g.contactEmail
                }}</a>
              }
            </p>
          }
        }
        <button
          type="button"
          class="mt-8 text-body-sm font-semibold text-primary hover:underline"
          (click)="reload()"
        >
          Réessayer
        </button>
      </div>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenanceScreen {
  readonly message = input<string | null>(null);
  readonly general = input<GeneralSettings | null>(null);

  protected reload(): void {
    location.reload();
  }
}
