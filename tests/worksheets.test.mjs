import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as hb from 'harfbuzzjs';
import { clean, cursiveLetters, printLetters } from '../src/worksheets/letters.ts';
import { dash, guides, layout, names } from '../src/worksheets/layout.ts';
import { pdf } from '../src/worksheets/pdf.ts';
import { articleHtml, faqItems } from '../src/worksheets/article.ts';
import { locales } from '../src/i18n.ts';

const file = (name) => readFile(new URL(`../public/worksheet-fonts/${name}`, import.meta.url));
const print = printLetters(JSON.parse(await file('print.json')));
const cursive = cursiveLetters(JSON.parse(await file('cursive.json')), hb, await file('cursive.ttf'));
const NAMES = { paper: 'letter', landscape: false, style: 'dashed', guides: 'full', size: 19.05, repeat: 0, trace: 0, blank: 2, example: true, each: true, heading: false };
const TEXT = { ...NAMES, size: 12.7, trace: 1, blank: 1, each: false, heading: true };
const label = { letters: print, name: 'Name', date: 'Date' };
/** Ink box of every written word on a page, in page coordinates. */
const boxes = (sheet, page) => page.marks.map((m) => {
  const xs = [], ys = [];
  for (const l of sheet.shapes[m.shape].lines) l.forEach((v, i) => (i % 2 ? ys : xs).push(v));
  return { x0: m.x + Math.min(...xs), x1: m.x + Math.max(...xs), y0: m.y + Math.min(...ys), y1: m.y + Math.max(...ys), pen: sheet.shapes[m.shape].width };
});
const insidePage = (sheet) => { for (const page of sheet.pages) for (const b of boxes(sheet, page)) assert.ok(b.x0 > 18 && b.x1 < sheet.width - 18 && b.y0 > 18 && b.y1 < sheet.height - 18, JSON.stringify(b)); };
const gap = (a, b) => { let d = Infinity; for (const p of a) for (const q of b) for (let i = 0; i < p.length; i += 2) for (let j = 0; j < q.length; j += 2) d = Math.min(d, Math.hypot(p[i] - q[j], p[i + 1] - q[j + 1])); return d; };

test('letters touch the guide lines they belong to, within half a pen width', () => {
  for (const letters of [print, cursive]) {
    const tolerance = letters === print ? 12 : 25; // of 1000; the pen is 55 wide
    const { base, x, cap, desc } = letters.metrics, near = (a, b, what) => assert.ok(Math.abs(a - b) <= tolerance, `${what}: ${a} for ${b}`);
    assert.ok(Math.abs((x - base) / (cap - base) - 0.5) < 0.01, 'the middle line is halfway');
    for (const c of letters === print ? 'aceimnorsuvwxz' : 'aceimnorsuvwx') near(letters.write(c).y0, base, `${c} on the baseline`);
    for (const c of letters === print ? 'acemnorsuvxz' : 'acemnouvx') near(letters.write(c).y1, x, `${c} to the middle line`);
    for (const c of letters === print ? 'ABDEHIKLMNRTXZbdfhkl' : 'ABDEHIKLMNPRbdfhkl') near(letters.write(c).y1, cap, `${c} to the top line`);
    for (const c of 'gjpqy') near(letters.write(c).y0, desc, `${c} below the line`);
  }
  const sheet = layout(['Hxg'], print, NAMES), row = sheet.pages[0].rows[0], ruled = guides(sheet, sheet.pages[0], 'full');
  assert.ok(Math.abs(row.cap - 54) < 0.01, '19.05 mm capitals are three quarters of an inch');
  assert.deepEqual(ruled.slice(0, 3).map((l) => +(row.y - l.y).toFixed(2)), [54, 27, 0]);
});

test('every pair of lowercase letters is joined, and so are the capitals the page names', () => {
  const abc = 'abcdefghijklmnopqrstuvwxyz', accented = 'áàâäãåéèêëíîïóôöõøúûüñçšžłýąęńśţğ', pen = 55;
  // the whole word must hang together: count the pieces, leaving out dots and accents above the letters
  const pieces = (text) => {
    const lines = cursive.write(text).lines.filter((l) => l.length > 2), group = lines.map((_, i) => i), root = (i) => (group[i] === i ? i : root(group[i]));
    const fine = lines.map((l) => { const out = []; for (let i = 0; i + 3 < l.length; i += 2) { const n = Math.ceil(Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 15) || 1; for (let k = 0; k <= n; k++) out.push(l[i] + ((l[i + 2] - l[i]) * k) / n, l[i + 1] + ((l[i + 3] - l[i + 1]) * k) / n); } return out; });
    for (let i = 0; i < lines.length; i++) for (let j = 0; j < i; j++) if (root(i) !== root(j) && gap([fine[i]], [fine[j]]) < pen * 0.6) group[root(i)] = root(j);
    return new Set(lines.map((l, i) => [root(i), Math.min(...l.filter((_, k) => k % 2))]).filter(([, low]) => low < 480).map(([r]) => r)).size;
  };
  const broken = [];
  for (const a of abc) for (const b of abc) if (pieces(`n${a}${b}n`) !== 1) broken.push(a + b);
  for (const a of 'bovwar') for (const b of accented) if (pieces(`n${a}${b}n`) !== 1) broken.push(a + b);
  for (const a of 'ACEIJKLMNQRUXYZ') for (const b of abc) if (pieces(`${a}${b}n`) !== 1) broken.push(a + b);
  assert.deepEqual(broken, []);
});

test('long names shrink or wrap and are never cut off', () => {
  const long = ['Wolfeschlegelsteinhausenbergerdorff', 'Maria Fernanda Gonzalez-Rodriguez de la Cruz', 'Anne-Marie', 'Ấ Nguyễn Thị Ánh Ngọc', 'x '.repeat(200)];
  for (const letters of [print, cursive]) for (const paper of ['letter', 'a4']) for (const landscape of [false, true]) for (const size of [9.525, 25.4]) {
    const sheet = layout(long, letters, { ...NAMES, paper, landscape, size });
    assert.equal(sheet.pages.length, long.length); insidePage(sheet);
    for (const page of sheet.pages) assert.ok(page.marks.some((m) => sheet.shapes[m.shape].gray > 0.2), 'something to trace');
    const text = layout([long.join(' ')], letters, { ...TEXT, paper, landscape, size }, label); insidePage(text);
  }
  for (const trace of [1, 6]) assert.equal(layout(long, print, { ...NAMES, landscape: true, size: 25.4, trace, blank: 4 }).pages.length, long.length);
  const wrapped = layout(['Maria Fernanda Gonzalez-Rodriguez'], print, NAMES).pages[0];
  assert.ok(wrapped.rows[0].cap > 50 && new Set(wrapped.marks.map((m) => m.y)).size > 2);
  const one = layout(['Christopher Montgomery'], print, NAMES).pages[0]; // only a little too long: smaller, one row
  assert.ok(one.rows[0].cap > 54 * 0.6 && one.rows[0].cap <= 54);
});

test('a class list gives one page per name, whatever it was pasted from', () => {
  const list = Array.from({ length: 30 }, (_, i) => `${i + 1}. Kid ${String.fromCharCode(65 + (i % 26))}`).join('\r\n') + '\n\n';
  assert.equal(names(list).length, 30); assert.equal(names(list)[0], 'Kid A');
  assert.deepEqual(names('Emma, Noah; José'), ['Emma', 'Noah', 'José']);
  assert.deepEqual(names('Smith, Emma\nLee\tMin'), ['Smith, Emma', 'Lee Min']);
  assert.deepEqual(names('- Ana\n• Luis\n3M Kid'), ['Ana', 'Luis', '3M Kid']);
  for (const paper of ['letter', 'a4']) {
    const sheet = layout(names(list), print, { ...NAMES, paper });
    assert.equal(sheet.pages.length, 30);
    for (const page of sheet.pages) { const written = new Set(page.marks.map((m) => m.y)); assert.equal(page.rows.length - written.size, 2, 'two empty rows'); }
  }
});

test('characters the alphabet lacks are named and never drawn', () => {
  assert.deepEqual(clean('李明 Li', print), { text: 'Li', missing: ['李', '明'] });
  assert.deepEqual(clean('Zoe\u0308 O\u02bbahu\u200b 👋🏽', cursive), { text: 'Zoë O‘ahu', missing: ['👋', '🏽'] });
  for (const letters of [print, cursive]) for (const name of ['Zoë', 'José', 'Łukasz', 'Nguyễn', 'O’Brien', "D'Angelo", 'Şükrü', 'Þóra', 'Željko', 'François', 'Bjørn']) {
    assert.deepEqual(clean(name, letters).missing, []);
    for (const c of name.replace(/[ıi]/g, '')) assert.ok(letters.write(c).lines.length, `${name}: ${c}`);
  }
  const sheet = layout(['Влад', 'Emma 李'], print, NAMES);
  assert.equal(sheet.pages.length, 1); assert.deepEqual(sheet.skipped, ['Влад']); assert.deepEqual(sheet.missing, ['В', 'л', 'а', 'д', '李']);
  assert.equal(layout([''], print, NAMES).pages.length, 1); // ruled paper
});

test('every character an alphabet claims leaves ink; the empty style keeps only the example', async () => {
  const listed = { print: Object.keys(JSON.parse(await file('print.json')).letters), cursive: [...JSON.parse(await file('cursive.json')).chars] };
  for (const [letters, chars] of [[print, listed.print], [cursive, listed.cursive]]) assert.deepEqual(chars.filter((c) => c.trim() && letters.has(c) && !letters.write(c).lines.length), []);
  for (const letters of [print, cursive]) for (const [c, n] of [['.', 1], ['!', 2], ['?', 2], [':', 2], ['i', 2], ['ë', 3]]) assert.ok(letters.write(c).lines.length >= n, `${c}: all its parts`);
  for (const set of [NAMES, TEXT]) { const page = layout(['Mia'], print, { ...set, style: 'empty', example: false, heading: false }).pages[0]; assert.equal(page.marks.length, 1); assert.ok(page.rows.length > 5); }
});

test('dashes keep both ends of a stroke', () => {
  const out = dash([0, 0, 100, 0, 100, 50], 5, 12);
  assert.deepEqual(out[0].slice(0, 2), [0, 0]); assert.deepEqual(out.at(-1).slice(-2), [100, 50]); assert.ok(out.length > 9);
  assert.deepEqual(dash([3, 4], 5, 12), [[3, 4]]);
});

test('the PDF has the right pages, no fonts and no images', async () => {
  const sheet = layout(['Olivia', 'Mateo'], print, { ...NAMES, paper: 'a4', landscape: true }), bytes = Buffer.from(await pdf(sheet, 'full', 'Name tracing')), text = bytes.toString('latin1');
  assert.match(text, /^%PDF-1\.4/); assert.equal(text.match(/\/Type\/Page\//g).length, 2); assert.equal(text.match(/MediaBox\[0 0 841\.89 595\.28\]/g).length, 2);
  assert.doesNotMatch(text, /\/Font|\/Image|Olivia/);
  const start = Number(/startxref\n(\d+)/.exec(text)[1]);
  assert.equal(text.slice(start, start + 4), 'xref');
  for (const [i, line] of text.slice(start).split('\n').slice(3).entries()) { if (!/ n $/.test(line)) break; assert.ok(text.startsWith(`${i + 1} 0 obj`, Number(line.slice(0, 10)))); }
});

test('both pages explain themselves in every language and link to each other', async () => {
  for (const locale of locales) {
    const text = (await import(`../src/worksheets/text/${locale}.ts`)).default;
    for (const [kind, other] of [['names', 'cursive-worksheet-generator'], ['cursive', 'name-tracing-generator']]) {
      const html = articleHtml(text, kind, locale);
      assert.match(html, new RegExp(`href="/${locale}/${other}/"`)); assert.doesNotMatch(html, /[{}]|undefined/); assert.ok(faqItems(text, kind).length >= 3);
    }
  }
});
