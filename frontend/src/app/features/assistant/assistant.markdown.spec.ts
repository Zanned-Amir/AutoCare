import { describe, expect, it } from 'vitest';

import { parseAssistantMarkdown, parseInlines } from './assistant.markdown';

describe('parseInlines', () => {
  it('reads bold, italic and code', () => {
    expect(parseInlines('Vidange **tous les 15 000 km**, *environ* `5W30`')).toEqual([
      { kind: 'text', text: 'Vidange ' },
      { kind: 'strong', text: 'tous les 15 000 km' },
      { kind: 'text', text: ', ' },
      { kind: 'em', text: 'environ' },
      { kind: 'text', text: ' ' },
      { kind: 'code', text: '5W30' },
    ]);
  });

  it('keeps an unfinished marker as text while streaming', () => {
    expect(parseInlines('Vérifiez **les plaq')).toEqual([
      { kind: 'text', text: 'Vérifiez **les plaq' },
    ]);
  });

  it('never turns markup into HTML', () => {
    expect(parseInlines('<img src=x onerror=alert(1)>')).toEqual([
      { kind: 'text', text: '<img src=x onerror=alert(1)>' },
    ]);
  });
});

describe('parseAssistantMarkdown', () => {
  it('splits headings, lists, a warning and a table', () => {
    const blocks = parseAssistantMarkdown(
      [
        '## En bref',
        'Probablement les **plaquettes**.',
        '',
        '- Bruit métallique',
        '- Pédale molle',
        '',
        '1. Vérifier',
        '2. Réserver',
        '',
        '> Arrêtez-vous si la pédale descend.',
        '',
        '| Pièce | Prix |',
        '|---|---|',
        '| Plaquettes | 80 DT |',
      ].join('\n'),
    );
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'paragraph',
      'list',
      'list',
      'callout',
      'table',
    ]);
    const ordered = blocks[3];
    expect(ordered?.kind === 'list' && ordered.ordered && ordered.items.length).toBe(2);
    const table = blocks[5];
    expect(table?.kind === 'table' && table.rows[0]?.[1]).toEqual([
      { kind: 'text', text: '80 DT' },
    ]);
  });

  it('joins wrapped lines into one paragraph', () => {
    expect(parseAssistantMarkdown('Ligne un\nligne deux')).toEqual([
      {
        kind: 'paragraph',
        inlines: [{ kind: 'text', text: 'Ligne un ligne deux' }],
      },
    ]);
  });
});
