import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { catchError, filter, from, map, of, switchMap, timer } from 'rxjs';

import { MaintenanceScreen } from '@features/platform/components/maintenance-screen';
import { PlatformStatus } from '@features/platform/platform.types';
import { Toaster } from '@shared/ui/toast';
import { environment } from '../environments/environment';

/** How often an open tab asks whether maintenance started or ended. */
const STATUS_POLL_MS = 120_000;

@Component({
  selector: 'app-root',
  imports: [MaintenanceScreen, RouterOutlet, Toaster],
  template: `
    @if (maintenance(); as status) {
      @defer {
        <app-maintenance-screen [message]="status.maintenanceMessage" [general]="status.general" />
      }
    } @else {
      <router-outlet />
    }
    <app-toaster />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly router = inject(Router);

  private readonly status = toSignal(
    timer(0, STATUS_POLL_MS).pipe(
      switchMap(() => from(fetchStatus()).pipe(catchError(() => of(null)))),
    ),
    { initialValue: null },
  );
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** Staff keep the backoffice (and its sign-in) during maintenance. */
  protected readonly maintenance = computed(() => {
    const status = this.status();
    return status?.maintenance && !this.url().startsWith('/admin') ? status : null;
  });
}

/** Plain fetch: the status is public, and HttpClient would weigh on the first load. */
async function fetchStatus(): Promise<PlatformStatus | null> {
  const response = await fetch(`${environment.apiUrl}/platform/status`);
  return response.ok ? ((await response.json()) as PlatformStatus) : null;
}
