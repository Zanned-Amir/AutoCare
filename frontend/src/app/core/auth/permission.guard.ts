import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { rememberLinkState } from '@core/navigation/link-state';
import { AuthStore } from './auth.store';

export const requireAuth: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  return auth.isAuthenticated() ? true : signInFirst(inject(Router), '/login', state.url);
};

export function requirePermission(permission: string): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthStore);
    const router = inject(Router);
    if (!auth.isAuthenticated()) {
      return signInFirst(router, '/login', state.url);
    }
    return auth.can(permission) ? true : router.createUrlTree(['/']);
  };
}

/** /admin pages need a backoffice session (staff login), not a customer one, even for an admin account. */
export function requireBackoffice(permission?: string): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthStore);
    const router = inject(Router);
    if (!auth.isAuthenticated() || auth.scope() !== 'backoffice') {
      return signInFirst(router, '/admin/login', state.url);
    }
    return !permission || auth.can(permission) ? true : router.createUrlTree(['/admin']);
  };
}

function signInFirst(router: Router, loginPage: string, url: string): UrlTree {
  rememberLinkState(url, router.currentNavigation()?.extras.state);
  return router.createUrlTree([loginPage], { queryParams: { redirect: url } });
}

/** Same-origin paths only, so ?redirect= cannot send someone to another site. */
export function safeRedirect(target: string | null | undefined, fallback = '/'): string {
  return target && target.startsWith('/') && !target.startsWith('//') ? target : fallback;
}

/** The welcome flow: signed in, and only until it is finished or skipped. */
export const requireOnboarding: CanActivateFn = (route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return signInFirst(router, '/login', state.url);
  }
  return auth.user()?.onboardingDone
    ? router.parseUrl(safeRedirect(route.queryParamMap.get('redirect')))
    : true;
};

/** For login/register pages: a signed-in user goes home instead. */
export const requireGuest: CanActivateFn = () =>
  inject(AuthStore).isAuthenticated() ? inject(Router).createUrlTree(['/']) : true;
