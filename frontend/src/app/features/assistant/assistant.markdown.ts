/**
 * Small Markdown reader for assistant answers: headings, paragraphs, lists, tables, quotes
 * (shown as a warning), rules and code, with **bold**, *italic* and `code` inside. It builds
 * plain data that the template renders, so model text never reaches innerHTML.
 * Works on a half-streamed answer: an unfinished `**` stays as text until it closes.
 */

export type InlineKind = 'text' | 'strong' | 'em' | 'code';

export interface Inline {
  kind: InlineKind;
  text: string;
}

export type Block =
  | { kind: 'heading'; level: 2 | 3; inlines: Inline[] }
  | { kind: 'paragraph'; inlines: Inline[] }
  | { kind: 'list'; ordered: boolean; start: number; items: Inline[][] }
  | { kind: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { kind: 'callout'; inlines: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'rule' };

const INLINE = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+`|\*[^*\s\n][^*\n]*?\*)/g;

export function parseInlines(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    const token = match[0];
    const index = match.index ?? 0;
    if (index > last) out.push({ kind: 'text', text: text.slice(last, index) });
    if (token.startsWith('**') || token.startsWith('__')) {
      out.push({ kind: 'strong', text: token.slice(2, -2) });
    } else if (token.startsWith('`')) {
      out.push({ kind: 'code', text: token.slice(1, -1) });
    } else {
      out.push({ kind: 'em', text: token.slice(1, -1) });
    }
    last = index + token.length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function cells(line: string): Inline[][] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => parseInlines(cell.trim()));
}

export function parseAssistantMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flush = () => {
    if (paragraph.length) {
      blocks.push({ kind: 'paragraph', inlines: parseInlines(paragraph.join(' ')) });
      paragraph = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;

    if (line.trim().startsWith('```')) {
      flush();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith('```')) code.push(lines[i++]!);
      blocks.push({ kind: 'code', text: code.join('\n') });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    if (RULE.test(line)) {
      flush();
      blocks.push({ kind: 'rule' });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      blocks.push({
        kind: 'heading',
        level: heading[1]!.length <= 2 ? 2 : 3,
        inlines: parseInlines(heading[2]!.replace(/\s*#+\s*$/, '')),
      });
      continue;
    }
    if (TABLE_ROW.test(line) && i + 1 < lines.length && TABLE_SEPARATOR.test(lines[i + 1]!)) {
      flush();
      const head = cells(line);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i]!)) rows.push(cells(lines[i++]!));
      i--;
      blocks.push({ kind: 'table', head, rows });
      continue;
    }
    const quote = QUOTE.exec(line);
    if (quote) {
      flush();
      const parts = [quote[1]!];
      while (i + 1 < lines.length && QUOTE.test(lines[i + 1]!))
        parts.push(QUOTE.exec(lines[++i]!)![1]!);
      blocks.push({ kind: 'callout', inlines: parseInlines(parts.join(' ').trim()) });
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = NUMBERED.exec(line);
    if (bullet || numbered) {
      flush();
      const ordered = !bullet;
      const start = numbered ? Number(numbered[1]) : 1;
      const items: Inline[][] = [];
      let j = i;
      while (j < lines.length) {
        const match = ordered ? NUMBERED.exec(lines[j]!) : BULLET.exec(lines[j]!);
        if (!match) break;
        items.push(parseInlines((ordered ? match[2] : match[1])!));
        j++;
      }
      blocks.push({ kind: 'list', ordered, start, items });
      i = j - 1;
      continue;
    }
    paragraph.push(line.trim());
  }
  flush();
  return blocks;
}
