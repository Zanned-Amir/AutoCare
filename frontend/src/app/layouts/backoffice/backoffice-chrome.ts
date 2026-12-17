import { Injectable, signal } from '@angular/core';

/**
 * What the current backoffice page tells the shell (toutestcasa AdminPageChrome): its title for
 * the phone top bar, and where "back" goes on a record page. Provided by BackofficeShell.
 */
@Injectable()
export class BackofficeChrome {
  /** First crumb of every page: the dashboard (admin) or the garage (pro). Set by the layout. */
  readonly home = signal<{ label: string; path: string } | null>(null);
  readonly title = signal<string | null>(null);
  readonly parentPath = signal<string | null>(null);
}
