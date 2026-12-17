import { Location } from '@angular/common';
import { inject, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

/**
 * Ids passed from one page to the next without showing in the address bar:
 * `<a routerLink="/diagnostic" [state]="{ vehicleId }">`. The browser keeps them with the
 * history entry, so refresh and back work. A copied link or a new tab opens the page without
 * them: what a page cannot do without belongs in its path.
 */
export interface LinkState {
  vehicleId?: string;
  serviceId?: string | null;
  diagnosticId?: string | null;
  organizationId?: string;
  userId?: string;
}

const KEYS = ['vehicleId', 'serviceId', 'diagnosticId', 'organizationId', 'userId'] as const;
const STORAGE_KEY = 'autocare.link-state';

/** The state of the page being shown, kept up to date when only its state or query changes. */
export function injectLinkState(): Signal<LinkState> {
  const router = inject(Router);
  const location = inject(Location);
  const read = (): LinkState => {
    const state = pick(location.getState());
    return Object.keys(state).length ? state : recall(location.path());
  };
  return toSignal(
    router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      map(read),
    ),
    { requireSync: true },
  );
}

/** Before sending someone to sign in: the page they come back to still needs its state. */
export function rememberLinkState(url: string, state: unknown): void {
  const picked = pick(state);
  if (Object.keys(picked).length) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ url, state: picked }));
  } else {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}

function recall(url: string): LinkState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as {
      url: string;
      state: unknown;
    } | null;
    return saved?.url === url ? pick(saved.state) : {};
  } catch {
    return {};
  }
}

function pick(state: unknown): LinkState {
  const source = (state ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    KEYS.filter((key) => typeof source[key] === 'string').map((key) => [key, source[key]]),
  );
}

/** Drops the query string from the address bar and the history: for one-time e-mail tokens. */
export function injectHideQuery(): () => void {
  const location = inject(Location);
  return () => location.replaceState(location.path().split('?')[0]!);
}
