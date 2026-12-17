import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BulkBar, CheckAll, CheckRow, bulkMessage, injectSelection, runBulk } from './bulk';

interface Row {
  id: string;
  locked?: boolean;
}

@Component({
  imports: [BulkBar, CheckAll, CheckRow],
  template: `
    <input id="all" [appCheckAll]="selection" />
    @for (row of rows(); track row.id) {
      <input [id]="row.id" [appCheckRow]="selection" [row]="row" [label]="row.id" />
    }
    <app-bulk-bar [count]="selection.count()" (cleared)="selection.clear()" />
  `,
})
class Host {
  readonly rows = signal<Row[]>([{ id: 'a' }, { id: 'b' }, { id: 'c', locked: true }]);
  readonly selection = injectSelection(
    () => this.rows(),
    (row: Row) => row.id,
    (row) => !row.locked,
  );
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const box = (id: string) => host.querySelector<HTMLInputElement>(`#${id}`)!;
  return { fixture, host, box, selection: fixture.componentInstance.selection };
}

describe('bulk selection', () => {
  it('ticks rows one by one, shows a dash, then ticks every selectable row', () => {
    const { fixture, host, box, selection } = render();
    expect(box('c').disabled).toBe(true);

    box('a').click();
    fixture.detectChanges();
    expect(selection.count()).toBe(1);
    expect(box('all').indeterminate).toBe(true);
    expect(host.textContent).toContain('1 sélectionné');

    box('all').click();
    fixture.detectChanges();
    expect(selection.items().map((row) => row.id)).toEqual(['a', 'b']);
    expect(box('all').checked).toBe(true);
    expect(host.textContent).toContain('2 sélectionnés');
  });

  it('drops rows that leave the page and hides the bar once cleared', () => {
    const { fixture, host, box, selection } = render();
    box('all').click();
    fixture.detectChanges();

    fixture.componentInstance.rows.set([{ id: 'b' }, { id: 'd' }]);
    fixture.detectChanges();
    expect(selection.items().map((row) => row.id)).toEqual(['b']);

    host.querySelector<HTMLButtonElement>('app-bulk-bar button')!.click();
    fixture.detectChanges();
    expect(selection.count()).toBe(0);
    expect(host.querySelector('app-bulk-bar [role=region]')).toBeNull();
  });
});

describe('runBulk', () => {
  it('keeps going after a failure and reports it', async () => {
    const seen: number[] = [];
    const result = await runBulk([1, 2, 3], async (n) => {
      seen.push(n);
      if (n === 2) throw new Error('boom');
    });
    expect(seen).toEqual([1, 2, 3]);
    expect(result).toMatchObject({ done: 2, failed: 1 });
    expect(result.error).toBeTruthy();
    const what = (n: number) => `${n} faits`;
    expect(bulkMessage(result, what)).toEqual({
      tone: 'error',
      text: `2 faits sur 3. 1 échec : ${result.error}`,
    });
    expect(bulkMessage({ done: 3, failed: 0, error: null }, what)).toEqual({
      tone: 'success',
      text: '3 faits.',
    });
  });
});
