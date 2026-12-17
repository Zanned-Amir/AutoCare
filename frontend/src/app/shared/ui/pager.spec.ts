import { TestBed } from '@angular/core/testing';

import { Pager } from './pager';

function render(page: { size: number; number: number; totalElements: number; totalPages: number }) {
  const fixture = TestBed.createComponent(Pager);
  fixture.componentRef.setInput('page', page);
  const asked: number[] = [];
  fixture.componentInstance.go.subscribe((n) => asked.push(n));
  fixture.detectChanges();
  return { host: fixture.nativeElement as HTMLElement, asked };
}

describe('Pager', () => {
  it('shows the range of the last page and goes back', () => {
    const { host, asked } = render({ size: 20, number: 2, totalElements: 45, totalPages: 3 });
    expect(host.textContent).toContain('41–45 sur 45');
    const [previous, next] = Array.from(host.querySelectorAll('button'));
    expect(next?.disabled).toBe(true);
    previous?.click();
    expect(asked).toEqual([1]);
  });

  it('has no buttons for one page and hides when empty', () => {
    expect(
      render({ size: 20, number: 0, totalElements: 3, totalPages: 1 }).host.querySelector('button'),
    ).toBeNull();
    expect(
      render({ size: 20, number: 0, totalElements: 0, totalPages: 0 }).host.classList,
    ).toContain('hidden');
  });
});
