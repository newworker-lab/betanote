/* Live view scanner: where the math, pictures, source headers, rules, quotes, list items, tables, code blocks and
   inline marks (bold and the like, links, page references, escaped marks) of a memo are, as text offsets. The live editor renders each one in place unless the
   cursor is inside it (then its source shows). Nothing inside a code block is scanned.
   Runs in the renderer bundle and in Node for tests. */
(function (root, factory) {
  // The memo heads the app writes, in every language (core/memo-labels.cjs, loaded before this in the page).
  const labels = typeof module === 'object' && module.exports ? (() => { const m = require('../core/memo-labels.cjs'); return () => m; })() : () => root.appMemoLabels;
  // Bold, italic, strike and highlight, found as the reading view finds them (md-marks.js).
  const marks = typeof module === 'object' && module.exports ? require('./md-marks.js') : root.appMdMarks;
  const api = factory(labels, marks);
  if (typeof module === 'object' && module.exports) module.exports = api; else root.appLiveScan = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (labels, { marks, syntax }) {
  // The patterns are the reading view's own (md-marks.js syntax), so the two views take the same lines for the same things.
  const { IMAGE, TABLE_RULE } = syntax, ITEM = new RegExp(syntax.LIST.source + '(' + syntax.TASK.source.slice(1) + ')?');
  // A head the app wrote, in whichever language wrote it; its label is the Korean kind name the editor compares with.
  const source = t => { const head = labels().readMemoHead(t); return head && !/[\]\n]/.test(head.detail) ? { label: head.kind === 'explain' ? 'AI 설명' : '그림 설명', detail: head.detail, page: head.page || null } : null; }; // i18n:keep — internal kind values
  function scan(text) {
    const out = [], lines = text.split('\n'), starts = [];
    let at = 0; for (const line of lines) { starts.push(at); at += line.length + 1; }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i], t = line.trim(), start = starts[i];
      // A code block, ``` or ~~~ to the same again (one never closed runs to the end, as in the reading view): one
      // range drawn as the reading view draws it; nothing in it is scanned.
      const fence = t.match(syntax.FENCE);
      if (fence) {
        let j = i + 1; while (j < lines.length && !lines[j].trim().startsWith(fence[1])) j++;
        const last = Math.min(j, lines.length - 1);
        out.push({ kind: 'codeBlock', from: start, to: starts[last] + lines[last].length, text: lines.slice(i, last + 1).join('\n'), lang: fence[2].trim() }); i = last; continue;
      }
      // A table: a line with | over a rule line, and the lines with | under them (markdown.js), one range drawn as a table.
      if (t.includes('|') && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1])) {
        let j = i + 2; while (j < lines.length && lines[j].includes('|') && lines[j].trim()) j++;
        out.push({ kind: 'table', from: start, to: starts[j - 1] + lines[j - 1].length, text: lines.slice(i, j).join('\n') }); i = j - 1; continue;
      }
      // $$ … $$ over several lines: one block from the opening line to the closing one.
      if (t.startsWith('$$') && !(t.length > 4 && t.endsWith('$$'))) {
        let j = i + 1; while (j < lines.length && !lines[j].trim().endsWith('$$')) j++;
        if (j < lines.length) {
          const body = [t.slice(2), ...lines.slice(i + 1, j), lines[j].trim().slice(0, -2)].join('\n').trim();
          out.push({ kind: 'mathBlock', from: start, to: starts[j] + lines[j].length, tex: body }); i = j; continue;
        }
      }
      // \[ … \] as a block, on one line or over several (the reading view reads it as $$ … $$: markdown.js normalizeMath).
      if (t.startsWith('\\[')) {
        let j = i; while (j < lines.length && !lines[j].trim().endsWith('\\]')) j++;
        if (j < lines.length && (j > i || t.length > 4)) {
          const body = lines.slice(i, j + 1).join('\n').trim().slice(2, -2).trim();
          if (body) { out.push({ kind: 'mathBlock', from: start, to: starts[j] + lines[j].length, tex: body }); i = j; continue; }
        }
      }
      const image = t.match(IMAGE); if (image) { const lead = line.indexOf(t); out.push({ kind: 'image', from: start + lead, to: start + lead + t.length, alt: image[1], name: image[2] }); continue; }
      const head = source(t); if (head) { const lead = line.indexOf(t); out.push({ kind: 'source', from: start + lead, to: start + lead + t.length, ...head }); continue; }
      // A rule: three or more of -, * or _ alone on a line (before the list: "- - -" is a rule, not an item).
      if (syntax.RULE.test(t)) { out.push({ kind: 'rule', from: start, to: start + line.length }); continue; }
      // A quoted line: its > (and the space after) is the marker; what follows is read for inline marks.
      const quote = line.match(syntax.QUOTE); if (quote) { out.push({ kind: 'quote', from: start, to: start + line.length, marker: quote[0].length }); inline(line, start, out, quote[0].length); continue; }
      const heading = line.match(syntax.HEADING); if (heading) out.push({ kind: 'heading', from: start, to: start + line.length, level: Math.min(3, heading[1].length), marker: heading[0].length });
      // A list item ("- ", "* ", "+ ", "1. ", "1) ", a to-do "- [ ] "), wherever it stands (right under a paragraph too, as
      // the reading view takes it): its marker, how deep it is (two spaces a level), its number or its box.
      const item = line.match(ITEM);
      if (item) out.push({ kind: 'list', from: start, to: start + line.length, marker: item[0].length, ordered: Boolean(item[3]), label: item[3] ? item[2] : null, depth: Math.floor(item[1].replace(/\t/g, '  ').length / 2), task: item[5] ? item[5].toLowerCase() : null });
      inline(line, start, out);
    }
    return out.sort((a, b) => a.from - b.from || b.to - a.to);
  }
  function inline(line, start, out, begin = 0) {
    const taken = begin ? [[0, begin]] : []; // ranges already used (a quote's marker, code, math) where no other mark starts
    const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
    // Code spans.
    for (let k = 0; k < line.length; k++) {
      if (line[k] !== '`') continue; const end = line.indexOf('`', k + 1); if (end < 0) break;
      out.push({ kind: 'code', from: start + k, to: start + end + 1, open: 1, close: 1 }); taken.push([k, end + 1]); k = end;
    }
    // $$x$$ on one line (display), then $x$.
    for (let k = 0; k < line.length; k++) {
      if (!free(k, k + 1)) continue;
      if (line[k] === '\\') { k++; continue; }
      if (line[k] !== '$') continue;
      if (line[k + 1] === '$') { const end = line.indexOf('$$', k + 2); if (end > k + 2 && free(k, end + 2)) { out.push({ kind: 'math', display: true, from: start + k, to: start + end + 2, tex: line.slice(k + 2, end) }); taken.push([k, end + 2]); k = end + 1; } else k++; continue; }
      if (/\s/.test(line[k + 1] || ' ')) continue;
      let end = -1; for (let m = k + 1; m < line.length; m++) { if (line[m] === '\\') { m++; continue; } if (line[m] === '$') { if (line[m + 1] !== '$' && !/\s/.test(line[m - 1]) && !/\d/.test(line[m + 1] || '')) end = m; break; } }
      if (end > k + 1 && free(k, end + 1)) { out.push({ kind: 'math', display: false, from: start + k, to: start + end + 1, tex: line.slice(k + 1, end) }); taken.push([k, end + 1]); k = end; }
    }
    // \( x \) and \[ x \] in a line, as the reading view reads them.
    for (const [open, close, display] of [['\\(', '\\)', false], ['\\[', '\\]', true]]) {
      for (let k = line.indexOf(open); k >= 0; k = line.indexOf(open, k + 2)) {
        const end = line.indexOf(close, k + 2);
        if (end < 0) break;
        if (end > k + 2 && free(k, end + 2) && line.slice(k + 2, end).trim()) { out.push({ kind: 'math', display, from: start + k, to: start + end + 2, tex: line.slice(k + 2, end).trim() }); taken.push([k, end + 2]); k = end; }
      }
    }
    // A mark kept as written by a backslash before it (\* is a star): the backslash hides, the mark is no marker.
    for (const m of line.matchAll(syntax.ESCAPE)) if (free(m.index, m.index + 2)) { out.push({ kind: 'escape', from: start + m.index, to: start + m.index + 2 }); taken.push([m.index, m.index + 2]); }
    // [label](https://…): the label is the link; the brackets and the address hide. The label keeps its own marks.
    for (const m of line.matchAll(syntax.LINK)) {
      const from = m.index, to = from + m[0].length, labelEnd = from + 1 + m[1].length;
      if (!free(from, from + 1) || !free(labelEnd, to)) continue;
      out.push({ kind: 'link', from: start + from, to: start + to, open: 1, close: to - labelEnd, url: m[2] }); taken.push([from, from + 1], [labelEnd, to]);
    }
    // An address written out, and (p. 3): a page of the paper.
    for (const m of line.matchAll(syntax.URL)) { const from = m.index + m[1].length, to = from + m[2].length; if (free(from, to)) { out.push({ kind: 'url', from: start + from, to: start + to, url: m[2] }); taken.push([from, to]); } }
    for (const m of line.matchAll(syntax.PAGE)) if (free(m.index, m.index + m[0].length)) out.push({ kind: 'page', from: start + m.index, to: start + m.index + m[0].length, page: Number(m[1]) });
    // Bold, italic, strike and highlight, one inside another where they nest; no marker inside code or math.
    for (const m of marks(line, k => !free(k, k + 1))) out.push({ ...m, from: start + m.from, to: start + m.to });
  }
  return { scan };
});
