import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { injectLinkState, rememberLinkState } from './link-state';

@Component({ template: '{{ state().userId }}|{{ state().vehicleId }}' })
class TargetPage {
  readonly state = injectLinkState();
}

describe('link state', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'target', component: TargetPage }])],
    });
  });

  it('hands ids to the next page without putting them in the URL', async () => {
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    await router.navigate(['/target'], { state: { userId: 'abc', other: 'ignored' } });
    harness.detectChanges();
    expect(router.url).toBe('/target');
    expect(harness.routeNativeElement?.textContent).toBe('abc|');
  });

  it('gives the state back after a sign-in, only to the page it was meant for', async () => {
    rememberLinkState('/target', { vehicleId: 'v1' });
    const harness = await RouterTestingHarness.create('/target');
    expect(harness.routeNativeElement?.textContent).toBe('|v1');

    await harness.navigateByUrl('/target?page=2');
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toBe('|');
  });
});
