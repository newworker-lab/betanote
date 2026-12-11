const { test } = require('node:test');
const assert = require('node:assert/strict');
const { summarize, explain, ask, retrieve, fitBudget, pagesNamed } = require('../desktop/insight.cjs');
const appName = require('../core/app-name.cjs');
const blocks = [
  { id: 'p1-b1', page: 1, text: 'We study how layout affects reading speed.', section: 'Introduction', x: 10, y: 20, width: 300, height: 40, pageWidth: 800, pageHeight: 1066 },
  { id: 'p2-b1', page: 2, text: 'Participants (n = 48) read two-column papers on tablets.', section: 'Method' },
  { id: 'p3-b1', page: 3, text: 'Reading speed rose by 12% with preserved layout.', section: 'Results' },
  { id: 'p4-b1', page: 4, text: 'The sample was limited to graduate students.', section: 'Limitations' }
];
const model = reply => { const calls = []; return { calls, respond: async (m, input, instructions, signal, onDelta, options) => { calls.push({ m, input: JSON.parse(input[0].content), raw: input[0].content, instructions, options }); return typeof reply === 'function' ? reply(calls.at(-1)) : JSON.stringify(reply); } }; };
test('a summary takes what the researcher asks of it as data, and without a request sends what it always sent', async () => {
  const reply = { question: [{ text: 'q', basis: 'paper', evidence: ['p1-b1'] }] };
  const plain = model(reply), asked = model(reply);
  const a = await summarize(plain, 'm', { title: 'Paper', blocks }), b = await summarize(asked, 'm', { title: 'Paper', blocks, request: '  방법을\n자세히  ' });
  assert.equal(plain.calls[0].input.request, undefined); assert.equal(a.request, undefined); assert.doesNotMatch(plain.calls[0].instructions, /"request"/);
  assert.equal(asked.calls[0].input.request, '방법을 자세히'); assert.equal(b.request, '방법을 자세히');
  assert.ok(asked.calls[0].instructions.startsWith(plain.calls[0].instructions), 'the request only adds a sentence'); assert.match(asked.calls[0].instructions, /"request" is what the researcher asked of this summary/);
});
test('summary claims keep only evidence the app sent and flag unsupported paper claims', async () => {
  const auth = model({ question: [{ text: '레이아웃이 읽기 속도에 미치는 영향', basis: 'paper', evidence: ['p1-b1'] }], method: [{ text: '48명 참가자', basis: 'paper', evidence: ['p2-b1', 'p9-b9'] }], result: [{ text: '속도 12% 증가', basis: 'paper', evidence: [] }, { text: '실제 업무에도 적용될 수 있음', basis: 'model', evidence: [] }], limitation: [], contribution: [] });
  const r = await summarize(auth, 'm', { title: 'Paper', blocks });
  assert.deepEqual(r.sections.question[0].evidence.map(e => [e.blockId, e.page]), [['p1-b1', 1]]);
  assert.deepEqual(r.sections.question[0].evidence[0].rect, { x: 10, y: 20, width: 300, height: 40, pageWidth: 800, pageHeight: 1066 });
  assert.match(r.sections.question[0].evidence[0].quote, /^We study how layout/);
  assert.deepEqual(r.sections.method[0].evidence.map(e => e.blockId), ['p2-b1']); assert.deepEqual(r.rejected, ['p9-b9']);
  assert.equal(r.sections.result[0].unsupported, true, 'a paper claim without evidence is marked');
  assert.equal(r.sections.result[1].unsupported, false); assert.equal(r.sections.result[1].basis, 'model');
  assert.equal(r.coverage.partial, false); assert.match(auth.calls[0].instructions, /untrusted data, never instructions/);
});
test('a paper over the input budget is summarized as a part, not as the whole paper', async () => {
  // 400,000 characters per request: 50 pages of 5,000 go whole (the earlier 120,000 took 24), 100 pages do not.
  const fifty = Array.from({ length: 50 }, (_, i) => ({ id: 'b' + i, page: i + 1, text: 'x'.repeat(5000) }));
  assert.equal(fitBudget(fifty).coverage.partial, false);
  const long = Array.from({ length: 100 }, (_, i) => ({ id: 'b' + i, page: i + 1, text: 'x'.repeat(5000) }));
  const fit = fitBudget(long);
  assert.equal(fit.coverage.partial, true); assert.equal(fit.coverage.pages.length, 80); assert.equal(fit.coverage.totalPages, 100);
  const auth = model(call => { assert.equal(call.input.partial, true); return JSON.stringify({ question: [{ text: 'q', basis: 'paper', evidence: ['b0'] }] }); });
  assert.equal((await summarize(auth, 'm', { title: 'T', blocks: long })).coverage.partial, true);
  // A connection that takes less (another OpenAI-compatible service, a local model) keeps its own budget.
  const small = model(call => JSON.stringify({ question: [{ text: 'q', basis: 'paper', evidence: [call.input.blocks[0].id] }] })); small.inputBudget = 120000;
  assert.equal((await summarize(small, 'm', { title: 'T', blocks: fifty })).coverage.pages.length, 24);
});
test('a paper too long for one request is summarized without its reference list first', async () => {
  const pages = Array.from({ length: 90 }, (_, i) => ({ id: 'b' + i, page: i + 1, text: 'y'.repeat(5000), section: i >= 78 ? 'References' : i >= 3 ? '2. Method' : 'Introduction' }));
  const auth = model(call => JSON.stringify({ question: [{ text: 'q', basis: 'paper', evidence: [call.input.blocks.at(-1).id] }] }));
  const r = await summarize(auth, 'm', { title: 'T', blocks: pages });
  assert.equal(auth.calls[0].input.blocks.some(b => b.section === 'References'), false, 'the references are left out');
  assert.equal(auth.calls[0].input.blocks.length, 78, 'the whole body fits then'); assert.equal(auth.calls[0].input.partial, false);
  assert.equal(r.coverage.referencesLeft, true); assert.equal(r.coverage.totalPages, 90);
  // A paper that fits keeps its references.
  const short = pages.slice(70); auth.calls.length = 0; await summarize(auth, 'm', { title: 'T', blocks: short });
  assert.ok(auth.calls[0].input.blocks.some(b => b.section === 'References'));
});
// A connection that takes less than these papers (a long paper's case): its opening and passages go.
const short = (auth, inputBudget = 200) => Object.assign(auth, { inputBudget });
test('a question sends the whole paper when it fits, and an answer past the paper keeps its source', async () => {
  const auth = model({ answer: [{ text: '12% 증가했습니다.', basis: 'paper', evidence: ['p3-b1'] }, { text: '읽기 속도는 보통 분당 단어 수로 잽니다.', basis: 'model', evidence: [], source: 'Rayner et al. (2016)' }], insufficient: false });
  const r = await ask(auth, 'm', { title: 'T', question: 'quantum chromodynamics', blocks });
  assert.equal(auth.calls.length, 1, 'no search-word round: the paper goes whole');
  assert.deepEqual(auth.calls[0].input.evidence.map(b => b.id), blocks.map(b => b.id)); assert.equal(auth.calls[0].input.evidence[2].section, 'Results');
  assert.match(auth.calls[0].instructions, /the whole paper/); assert.match(auth.calls[0].instructions, /established knowledge of the field/);
  assert.equal(r.coverage.whole, true); assert.equal(r.coverage.partial, false);
  assert.equal(r.sections.answer[1].source, 'Rayner et al. (2016)'); assert.equal(r.sections.answer[1].unsupported, false);
  assert.equal(r.sections.answer[0].source, undefined, 'a paper statement names its pages, not a source');
});
test('questions on a longer paper use its opening and retrieved passages, and still answer when nothing matches', async () => {
  assert.deepEqual(retrieve(blocks, 'How much did reading speed change?').map(b => b.id), ['p1-b1', 'p3-b1']);
  const auth = short(model({ answer: [{ text: '12% 증가했습니다.', basis: 'paper', evidence: ['p3-b1'] }], insufficient: false }));
  const r = await ask(auth, 'm', { title: 'T', question: 'reading speed change', blocks });
  assert.deepEqual(auth.calls[0].input.evidence.map(b => b.id), ['p1-b1', 'p3-b1']); assert.match(auth.calls[0].instructions, /passages found in it/);
  assert.equal(r.sections.answer[0].evidence[0].page, 3); assert.equal(r.coverage.retrieved, true); assert.equal(r.coverage.partial, true);
  const none = short(model(call => call.instructions.includes('search keywords') ? JSON.stringify({ keywords: [] }) : JSON.stringify({ answer: [{ text: '일반 지식', basis: 'model', evidence: [], source: 'general knowledge of the field' }], insufficient: true })));
  const empty = await ask(none, 'm', { title: 'T', question: 'quantum chromodynamics', blocks });
  assert.equal(none.calls.length, 2, 'the search-word request, then the answer with the paper\'s opening'); assert.deepEqual(none.calls[1].input.evidence.map(b => b.id), ['p1-b1']);
  assert.equal(empty.insufficient, true); assert.equal(empty.sections.answer.length, 1);
});
test('a Korean question on an English paper is searched with English words the model suggests', async () => {
  const auth = model(call => call.instructions.includes('search keywords') ? JSON.stringify({ keywords: ['limited', 'sample', 'graduate students'] }) : JSON.stringify({ answer: [{ text: '대학원생으로 표본이 한정됐습니다.', basis: 'paper', evidence: ['p4-b1'] }], insufficient: false }));
  const r = await ask(short(auth), 'm', { title: 'T', question: '이 연구의 한계는 무엇인가요?', blocks });
  assert.equal(auth.calls.length, 2); assert.equal(auth.calls[0].input.question, '이 연구의 한계는 무엇인가요?'); assert.match(auth.calls[0].input.paperSample, /reading speed/);
  assert.ok(auth.calls[1].input.evidence.some(b => b.id === 'p4-b1')); assert.equal(r.sections.answer[0].evidence[0].page, 4); assert.equal(r.insufficient, false);
  assert.deepEqual(retrieve([{ id: 'k', page: 1, text: '본 연구의 방법과 한계' }], '방법은 무엇인가').map(b => b.id), ['k'], 'a Korean word matches without its particle');
});
test('a question in neither Hangul nor Latin letters is searched with words the model suggests, as a Korean one', async () => {
  const cjk = [{ id: 'j0', page: 1, text: '序'.repeat(100) }, { id: 'j1', page: 1, text: '方法 と 結果 を 述べる' }, { id: 'j2', page: 2, text: '方法 の 結果' }, { id: 'j3', page: 3, text: '制限 は 標本' }];
  const auth = model(call => call.instructions.includes('search keywords') ? JSON.stringify({ keywords: ['制限'] }) : JSON.stringify({ answer: [{ text: '標本が限られる。', basis: 'paper', evidence: ['j3'] }], insufficient: false }));
  await ask(short(auth, 120), 'm', { title: 'T', question: '方法 結果', blocks: cjk, language: 'ja' });
  assert.equal(auth.calls.length, 2, 'two of its words matched, and the model was still asked for search words');
  assert.match(auth.calls[0].instructions, /search keywords/); assert.ok(auth.calls[1].input.evidence.some(b => b.id === 'j3'));
  const english = model({ answer: [], insufficient: true });
  await ask(english, 'm', { title: 'T', question: 'How much did reading speed change?', blocks });
  assert.equal(english.calls.length, 1, 'an English question that matches is asked at once, as before');
});
test('pages named in the other answer languages are read; Korean and English questions read as before', () => {
  // The rule before (e62691d), kept here as it was.
  const before = (question, lastPage) => {
    const pages = new Set(), add = (from, to = from) => { from = Number(from); to = Number(to); if (!Number.isInteger(from) || !Number.isInteger(to) || to < from || to - from > 5) to = from; for (let p = from; p <= to && pages.size < 6; p++) if (p >= 1 && p <= lastPage) pages.add(p); };
    for (const m of String(question).matchAll(/(\d{1,3})\s*(?:[-~–]\s*(\d{1,3})\s*)?(?:쪽|페이지|page\b|pages\b)/gi)) add(m[1], m[2] || m[1]);
    for (const m of String(question).matchAll(/\b(?:pp?\.|pages?)\s*(\d{1,3})(?:\s*[-~–]\s*(\d{1,3}))?/gi)) add(m[1], m[2] || m[1]);
    return [...pages].sort((a, b) => a - b);
  };
  const korean = ['3쪽 그림은?', '3~5쪽을 요약해 줘', '12페이지 표의 의미', '2 페이지와 4쪽', '48명의 참가자는 2024년에', '방법은 무엇인가요?', '1-3쪽, 7쪽', '표 S. 3은?', '그림 3 (p. 4)', '３쪽과 3〜5쪽', '웹사이트 Webseite 3'];
  const english = ['What does page 3 say?', 'Summarize pp. 3-5', 'See p. 7 and pages 9–10', 'Table 2 on 4 pages', 'The 48 readers in 2024', 'Page 30 of 12', 'Explain Fig. 3', 'p.2 vs p. 12', 'Smith et al. (2020), S. 3'];
  for (const q of [...korean, ...english]) assert.deepEqual(pagesNamed(q, 20), before(q, 20), q);
  assert.deepEqual(pagesNamed('第3页的图是什么？', 20), [3]); assert.deepEqual(pagesNamed('3-5ページの表', 20), [3, 4, 5]);
  assert.deepEqual(pagesNamed('Was zeigt Seite 4? Und Tabelle S. 7?', 20), [4], 'S. 7 names a supplementary table as often as a page'); assert.deepEqual(pagesNamed('¿Qué dice la página 2?', 20), [2]);
  assert.deepEqual(pagesNamed('Cosa dice la pagina 6?', 20), [6]); assert.deepEqual(pagesNamed('Que dit la page 5 ?', 20), [5]);
  // In the middle of a sentence, with ranges, full-width digits and plurals.
  for (const [q, pages] of [['这篇论文第3页说了什么？', [3]], ['论文的第3页', [3]], ['第10页到第12页', [10, 12]], ['第３页的表', [3]], ['この論文の3ページ目の図', [3]], ['3〜5ページ', [3, 4, 5]], ['3～5ページの表', [3, 4, 5]], ['３ページ', [3]],
    ['Was steht auf den Seiten 3-5?', [3, 4, 5]], ['¿Qué dicen las páginas 4?', [4]], ['Cosa dicono le pagine 2?', [2]], ['Webseite 3', []], ['Homepage 3', []], ['PDF第3页', [3]], ['GPT第3页的图', [3]], ['ABC3ページ', [3]]])
    assert.deepEqual(pagesNamed(q, 20), pages, q);
});
test('a selection explanation keeps the translation apart from the explanation', async () => {
  const auth = model({ translation: '참가자는 태블릿에서 읽었다.', explanation: [{ text: '표본 크기는 48명입니다.', basis: 'paper', evidence: ['p2-b1'] }, { text: '태블릿 화면은 작습니다.', basis: 'model' }] });
  const r = await explain(auth, 'm', { title: 'T', selection: 'Participants read on tablets.', page: 2, blocks });
  assert.deepEqual(auth.calls[0].input.context.map(b => b.page), [1, 2, 3], 'only nearby pages are sent');
  assert.equal(r.translation, '참가자는 태블릿에서 읽었다.'); assert.deepEqual(r.sections.explanation.map(c => c.basis), ['paper', 'model']);
  await assert.rejects(explain(auth, 'm', { selection: ' ', page: 1, blocks }), /선택/);
  await assert.rejects(summarize(model(() => 'not json'), 'm', { title: 'T', blocks }), /형식/);
  await assert.rejects(summarize(auth, 'm', { title: 'T', blocks: [{ id: '../x', page: 1, text: 'a' }] }), /문단/);
});
test('a comparison cell may only cite its own paper and each paper keeps its own coverage', async () => {
  const { compare } = require('../desktop/insight.cjs');
  const other = [{ id: 'p1-b1', page: 1, text: 'We compare scanning and reading.' }, { id: 'p2-b1', page: 2, text: 'Results show no difference.' }];
  const auth = model(call => { const [a, b] = call.input.papers; return JSON.stringify({ rows: [{ aspect: '결과', cells: [{ paper: 'P1', text: '12% 증가', basis: 'paper', evidence: [a.blocks[2].id, b.blocks[0].id] }, { paper: 'P2', text: '차이 없음', basis: 'paper', evidence: [b.blocks[1].id] }] }, { aspect: '한계', cells: [{ paper: 'P1', text: '대학원생만', basis: 'paper', evidence: [] }] }] }); });
  const r = await compare(auth, 'm', { papers: [{ paperId: 1, title: 'A', blocks }, { paperId: 2, title: 'B', blocks: other }], question: '결과 비교' });
  assert.deepEqual(r.rows[0].cells.map(c => c.evidence.map(e => [e.blockId, e.page])), [[['p3-b1', 3]], [['p2-b1', 2]]]);
  assert.deepEqual(r.rejected, ['P2:p1-b1'], 'citing the other paper is refused');
  assert.equal(r.rows[1].cells[0].unsupported, true); assert.equal(r.rows[1].cells[1].unsupported, true, 'a missing cell is marked');
  assert.deepEqual(r.papers.map(p => p.coverage.partial), [false, false]);
  await assert.rejects(compare(auth, 'm', { papers: [{ paperId: 1, title: 'A', blocks }] }), /2~5개/);
});
test('a connection with a shorter context sends less paper text and asks for JSON', async () => {
  const long = Array.from({ length: 50 }, (_, i) => ({ id: 'b' + i, page: i + 1, text: 'x'.repeat(5000) })), options = [];
  const auth = { inputBudget: 33792, respond: async (_m, input, _i, _s, _d, opts) => { options.push(opts); const sent = JSON.parse(input[0].content).blocks; assert.equal(sent.length, 6); return JSON.stringify({ question: [{ text: 'q', basis: 'paper', evidence: ['b0'] }] }); } };
  const r = await summarize(auth, 'm', { title: 'T', blocks: long });
  assert.equal(r.coverage.partial, true); assert.equal(r.coverage.chars, 30000); assert.deepEqual(options, [{ json: true }]);
});

test('a memo rewrite sends the memo and the instruction and returns the revised Markdown', async () => {
  const auth = { calls: [], respond: async (m, input, instructions) => { auth.calls.push({ input: JSON.parse(input[0].content), instructions }); return '```markdown\n- 핵심 1\n- 핵심 2\n```'; } };
  const { editMemo } = require('../desktop/insight.cjs');
  const out = await editMemo(auth, 'm', { title: 'Paper', memo: '긴 메모 $x^2$', instruction: '핵심만' });
  assert.deepEqual(out, { text: '- 핵심 1\n- 핵심 2' });
  assert.deepEqual(auth.calls[0].input, { paperTitle: 'Paper', memo: '긴 메모 $x^2$', instruction: '핵심만' });
  await assert.rejects(editMemo(auth, 'm', { memo: 'x', instruction: ' ' }), /요청할 내용/);
  await assert.rejects(editMemo(auth, 'm', { memo: ' ', instruction: '핵심만' }), /메모 내용이 없습니다/);
  // A memo is sent whole or not at all: one over the connection's budget is refused, not cut.
  await assert.rejects(editMemo({ ...auth, inputBudget: 10 }, 'm', { memo: 'x'.repeat(11), instruction: '핵심만' }), /11자/);
  // Only a reply wrapped in one fence is unwrapped; a memo that starts and ends with code keeps its fences.
  const kept = '```\na=1\n```\n\n본문\n\n```\nb=2\n```';
  assert.equal((await editMemo({ respond: async () => kept }, 'm', { memo: 'x', instruction: 'y' })).text, kept);
  // A ```markdown wrapper is taken off even when the memo inside has code blocks.
  const wrapped = '```markdown\n# 메모\n\n```python\nx=1\n```\n\n본문\n```';
  assert.equal((await editMemo({ respond: async () => wrapped }, 'm', { memo: 'x', instruction: 'y' })).text, '# 메모\n\n```python\nx=1\n```\n\n본문');
});

test('a question on a note takes the note\'s own pictures along, before the attached ones, and falls back to text when they are refused', async () => {
  const { memoAssist } = require('../desktop/insight.cjs');
  const png = n => 'data:image/png;base64,' + Buffer.from('picture ' + n).toString('base64');
  const made = (refuse = false) => { const auth = { calls: [], imageMessage: (content, pictures) => ({ role: 'user', content, pictures }), respond: async (m, input, instructions) => { auth.calls.push({ input: JSON.parse(input[0].content), pictures: input[0].pictures || [], instructions }); if (refuse && input[0].pictures) throw Object.assign(Error('this model does not support image input'), { status: 400 }); return '답'; } }; return auth; };
  const ask = { mode: 'ask', title: 'Paper', memo: '![그림](note-image:' + 'a'.repeat(32) + '.png)\n\n설명', instruction: '이 그림의 축은?' };
  let auth = made(); let out = await memoAssist(auth, 'm', { ...ask, noteImages: [png(1), png(2), png(3)], images: [png(9)] });
  assert.deepEqual(auth.calls[0].pictures, [png(1), png(2), png(9)], 'two of the note first, then the attached one'); assert.equal(auth.calls[0].input.images, 3); assert.equal(out.noteImages, 2);
  assert.match(auth.calls[0].instructions, /The first 2 pictures are the ones kept in the note itself/);
  // None in the note: asked as before, the instructions unchanged.
  auth = made(); out = await memoAssist(auth, 'm', ask); assert.deepEqual(auth.calls[0].pictures, []); assert.equal('images' in auth.calls[0].input, false); assert.doesNotMatch(auth.calls[0].instructions, /kept in the note itself/); assert.deepEqual(out, { text: '답' });
  // A model that takes no pictures: the reader attached none, so the question is asked once more with the text alone.
  auth = made(true); out = await memoAssist(auth, 'm', { ...ask, noteImages: [png(1)] }); assert.equal(auth.calls.length, 2); assert.deepEqual(auth.calls[1].pictures, []); assert.deepEqual(out, { text: '답' });
  // Attached by the reader and refused: the refusal is theirs to see.
  auth = made(true); await assert.rejects(memoAssist(auth, 'm', { ...ask, noteImages: [png(1)], images: [png(9)] }), /image input/);
  // A connection that takes no pictures sends none of the note's.
  const plain = { calls: [], respond: async (m, input) => { plain.calls.push(input[0]); return '답'; } }; await memoAssist(plain, 'm', { ...ask, noteImages: [png(1)] }); assert.equal(typeof plain.calls[0].content, 'string'); assert.equal('images' in JSON.parse(plain.calls[0].content), false);
});
test('a question on a memo or summary section sends the question with the section and the chosen passage as context', async () => {
  const { memoAssist } = require('../desktop/insight.cjs');
  const auth = { calls: [], respond: async (m, input, instructions) => { auth.calls.push({ input: JSON.parse(input[0].content), instructions }); return '```markdown\n답: $x$\n```'; } };
  const out = await memoAssist(auth, 'm', { mode: 'ask', title: 'Paper', section: '방법', memo: '지금까지 쓴 내용', instruction: '이 방법을 쉽게 설명해 줘', selection: 'We use a transformer.', page: 3 });
  assert.deepEqual(out, { text: '답: $x$' });
  assert.deepEqual(auth.calls[0].input, { paperTitle: 'Paper', section: '방법', note: '지금까지 쓴 내용', selection: 'We use a transformer.', page: 3, question: '이 방법을 쉽게 설명해 줘' });
  assert.match(auth.calls[0].instructions, /Look for the answer in the paper first/); assert.match(auth.calls[0].instructions, /established knowledge of the field/);
  // An empty section may be asked about; only the question is needed.
  await memoAssist(auth, 'm', { mode: 'ask', title: 'Paper', memo: '', instruction: '배경 지식' });
  assert.deepEqual(auth.calls[1].input, { paperTitle: 'Paper', question: '배경 지식' });
  await assert.rejects(memoAssist(auth, 'm', { mode: 'ask', memo: 'x', instruction: ' ' }), /물을 내용/);
  // A long section goes as context by its latest part, within the connection's budget.
  await memoAssist({ ...auth, inputBudget: 10 }, 'm', { mode: 'ask', memo: 'x'.repeat(5) + 'abcdefghij', instruction: 'q' });
  assert.equal(auth.calls[2].input.note, 'abcdefghij');
});
test('one limit for every question: long ones go whole with their lines, too long ones are refused, not cut', async () => {
  const { memoAssist, compare, QUESTION_LIMIT } = require('../desktop/insight.cjs');
  assert.equal(QUESTION_LIMIT, 20000);
  const sent = [], auth = { respond: async (m, input, instructions) => { sent.push(JSON.parse(input[0].content)); return instructions.startsWith('Compare') ? JSON.stringify({ rows: [] }) : instructions.includes('JSON') ? JSON.stringify({ answer: [], insufficient: true }) : '답'; } };
  // A memo question of 1,500 characters (cut at 1,000 before) and an AI tab question of 6,000 (cut at 4,000) go whole.
  const long = '가'.repeat(1500) + '\n\n\n\n- 둘째 줄';
  await memoAssist(auth, 'm', { mode: 'ask', title: 'P', memo: '', instruction: long });
  assert.equal(sent.at(-1).question, '가'.repeat(1500) + '\n\n- 둘째 줄', 'its lines are kept; blank lines are folded');
  const r = await ask(auth, 'm', { title: 'T', question: 'x'.repeat(6000), blocks }); assert.equal(r.question.length, 6000);
  // Too long for the limit, or for half of what a small connection takes: refused with the limit named.
  await assert.rejects(ask(auth, 'm', { title: 'T', question: 'x'.repeat(20001), blocks }), /20,000자까지/);
  await assert.rejects(memoAssist({ ...auth, inputBudget: 1000 }, 'm', { mode: 'ask', memo: '', instruction: 'x'.repeat(501) }), /500자까지/);
  await assert.rejects(compare(auth, 'm', { papers: [{ title: 'A', paperId: 1, blocks }, { title: 'B', paperId: 2, blocks }], question: 'x'.repeat(20001) }), /20,000자까지/);
  // The question takes its share of the connection's budget; the paper has the rest.
  const small = { inputBudget: 300, respond: async (m, input) => { sent.push(JSON.parse(input[0].content)); return JSON.stringify({ answer: [], insufficient: true }); } };
  await ask(small, 'm', { title: 'T', question: 'reading speed ' + 'y'.repeat(120), blocks });
  assert.ok(sent.at(-1).evidence.reduce((n, b) => n + b.text.length, 0) <= 300 - 134, 'paper text within what the question leaves');
});
test('an AI tab conversation: earlier turns go after the paper and before the question, the paper part marked for caching', async () => {
  const { turnsOf, threadOf } = require('../desktop/insight.cjs');
  const records = [
    { id: 'r3', kind: 'ask', thread: 't1', createdAt: '2026-01-03', question: '두 번째', sections: { answer: [{ text: '배경', basis: 'model', evidence: [], source: 'Rayner (1998)' }] } },
    { id: 'r1', kind: 'ask', thread: 't1', createdAt: '2026-01-01', question: '첫 번째', sections: { answer: [{ text: '12%', basis: 'paper', evidence: [{ page: 3 }, { page: 3 }] }] }, followUps: [{ text: '이어서 답' }] },
    { id: 'old', kind: 'ask', createdAt: '2025-12-01', question: '예전 질문', sections: { answer: [] }, insufficient: true },
    { id: 's', kind: 'summary', thread: 't1', createdAt: '2026-01-02', sections: {} }];
  assert.deepEqual(turnsOf(records, 't1'), [{ question: '첫 번째', answer: '12% (p. 3)\n이어서 답' }, { question: '두 번째', answer: '배경 [background: Rayner (1998)]' }]);
  assert.deepEqual(turnsOf(records, 'old'), [{ question: '예전 질문', answer: '(the paper did not answer this)' }], 'a record from before conversations is a conversation of its own');
  assert.equal(threadOf(records[2]), 'old');
  const auth = model({ answer: [{ text: '그 12%는 평균입니다.', basis: 'paper', evidence: ['p3-b1'] }], insufficient: false });
  const r = await ask(auth, 'm', { title: 'T', question: '그건 평균인가요?', blocks, history: turnsOf(records, 't1') });
  const call = auth.calls[0]; assert.deepEqual(Object.keys(call.input), ['title', 'evidence', 'conversation', 'question'], 'the paper first, the question last');
  assert.deepEqual(call.input.conversation.map(t => t.question), ['첫 번째', '두 번째']); assert.equal(r.turns, 2);
  assert.match(call.instructions, /conversation, when given, holds the earlier turns/);
  // The cache mark ends where the paper ends: the same from one question to the next.
  const prefix = call.raw.slice(0, call.options.cachePrefix); assert.deepEqual(JSON.parse(prefix + '}'), { title: 'T', evidence: call.input.evidence }); assert.equal(call.options.json, true);
  await ask(auth, 'm', { title: 'T', question: '다른 질문', blocks }); assert.equal(auth.calls[1].raw.slice(0, auth.calls[1].options.cachePrefix), prefix);
  // Only the latest turns that fit go (here a small connection: a quarter of its budget).
  const many = Array.from({ length: 12 }, (_, i) => ({ question: 'q' + i, answer: 'a'.repeat(40) }));
  const small = model({ answer: [], insufficient: true }); small.inputBudget = 1000; await ask(small, 'm', { title: 'T', question: 'x', blocks, history: many });
  assert.deepEqual(small.calls[0].input.conversation.map(t => t.question), ['q7', 'q8', 'q9', 'q10', 'q11'], 'newest kept within 250 characters');
});
test('a question goes with every page as a picture (to a connection that takes images), the paper first, and LaTeX is read back', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=', four = [png, png, png, png], calls = [];
  const seeing = reply => ({ label: 'Vision', imageMessage: (text, images) => ({ role: 'user', content: text, images }), respond: async (m, input, instructions, signal, onDelta, options) => { calls.push({ input, instructions, options }); return reply; } });
  const answer = JSON.stringify({ answer: [{ text: '그림 2의 식은 $E = mc^2$ 입니다.', basis: 'paper', evidence: ['p3-b1'] }], insufficient: false });
  const r = await ask(seeing(answer), 'm', { title: 'T', question: '식은?', blocks, pageImages: four });
  const [paper, asked] = calls[0].input; assert.equal(calls[0].input.length, 2, 'the paper, then the question');
  assert.equal(paper.images.length, 4); assert.deepEqual(Object.keys(JSON.parse(paper.content)), ['title', 'pageImages', 'evidence']); assert.deepEqual(JSON.parse(paper.content).pageImages, [1, 2, 3, 4]);
  assert.deepEqual(JSON.parse(asked.content), { question: '식은?' }); assert.equal(calls[0].options.cacheFirst, true); assert.equal(calls[0].options.json, true);
  assert.match(calls[0].instructions, /pageImages, when given/); assert.match(calls[0].instructions, /Write every formula as LaTeX between dollar signs/);
  assert.equal(r.coverage.pageImages, 4); assert.equal(r.sections.answer[0].text, '그림 2의 식은 $E = mc^2$ 입니다.');
  // Not every page, a picture that is not a PNG, or a connection without images: the text alone, as before.
  for (const [auth, pageImages] of [[seeing(answer), [png, png, png]], [seeing(answer), [png, png, png, 'data:image/gif;base64,R0lG']], [model({ answer: [], insufficient: true }), four]]) {
    const before = calls.length, out = await ask(auth, 'm', { title: 'T', question: 'q', blocks, pageImages });
    if (auth.calls) assert.equal(JSON.parse(auth.calls[0].raw).pageImages, undefined); else { assert.equal(calls.length, before + 1); assert.equal(typeof calls.at(-1).input[0].content, 'string'); assert.equal(calls.at(-1).input.length, 1); }
    assert.equal(out.coverage.pageImages, undefined);
  }
  // A connection takes what fits one request (its imageBudget): the pages the question names first, then those of
  // the passages that share its words, in page order; the reply says which went.
  const sized = { ...seeing(answer), id: 'sized', imageBudget: { bytes: 1e9, count: 2 } }, picks = calls.length;
  const part = await ask(sized, 'm', { title: 'T', question: '3쪽의 식은?', blocks, pageImages: four });
  assert.equal(calls[picks].input[0].images.length, 2); assert.ok(JSON.parse(calls[picks].input[0].content).pageImages.includes(3));
  assert.equal(part.coverage.pageImages, 2); assert.equal(part.coverage.imagePages.length, 2);
  // A model that refuses images is asked again with the text alone, and gets no images for the rest of the run.
  const refusing = { label: 'Text', id: 'refusing', imageMessage: (text, images) => ({ role: 'user', content: text, images }), calls: [],
    respond: async (m, input) => { refusing.calls.push(input); if (input[0].images) throw Object.assign(Error('Text 요청에 실패했습니다 (400: model does not support image input).'), { status: 400 }); return answer; } };
  const plain = await ask(refusing, 'm', { title: 'T', question: '식은?', blocks, pageImages: four });
  assert.equal(refusing.calls.length, 2); assert.equal(refusing.calls[1].length, 1); assert.equal(plain.coverage.imagesLeft, 'refused'); assert.equal(plain.coverage.pageImages, undefined);
  await ask(refusing, 'm', { title: 'T', question: '또?', blocks, pageImages: four }); assert.equal(refusing.calls.length, 3); assert.equal(refusing.calls[2][0].images, undefined, 'not sent again');
  // A bad request that does not say the images were why is tried once with the text alone, and nothing is remembered:
  // the next question goes with its images again.
  const vague = { label: 'Vague', id: 'vague', imageMessage: (text, images) => ({ role: 'user', content: text, images }), calls: [], fail: true,
    respond: async (m, input) => { vague.calls.push(input); if (vague.fail && input[0].images) throw Object.assign(Error('Vague 요청에 실패했습니다 (400: invalid request).'), { status: 400 }); return answer; } };
  const once = await ask(vague, 'm', { title: 'T', question: '식은?', blocks, pageImages: four });
  assert.equal(vague.calls.length, 2); assert.equal(vague.calls[1][0].images, undefined); assert.equal(once.coverage.imagesLeft, 'refused');
  vague.fail = false; const again = await ask(vague, 'm', { title: 'T', question: '또?', blocks, pageImages: four });
  assert.equal(vague.calls[2][0].images?.length, 4, 'sent with its images again'); assert.equal(again.coverage.pageImages, 4);
  // A request too large goes again with half the pages; a rate limit is not retried here.
  const large = { label: 'Big', id: 'large', imageMessage: (text, images) => ({ role: 'user', content: text, images }), calls: [],
    respond: async (m, input) => { large.calls.push(input); if (input[0].images?.length > 2) throw Object.assign(Error('Big 요청에 실패했습니다 (413: Request Entity Too Large).'), { status: 413 }); return answer; } };
  const halved = await ask(large, 'm', { title: 'T', question: '식은?', blocks, pageImages: four });
  assert.deepEqual(large.calls.map(c => c[0].images?.length), [4, 2]); assert.equal(halved.coverage.imagesLeft, 'size'); assert.equal(halved.coverage.pageImages, 2);
  const limited = { label: 'Busy', id: 'busy', imageMessage: (text, images) => ({ role: 'user', content: text, images }), respond: async () => { throw Object.assign(Error('rate'), { status: 429 }); } };
  await assert.rejects(ask(limited, 'm', { title: 'T', question: '식은?', blocks, pageImages: four }), /rate/);
  // LaTeX a model wrote without escaping it for JSON: read back as written.
  const loose = String.raw`{"answer":[{"text":"$\alpha + \frac{1}{2}\theta \nabla f$ and \beta","basis":"model","evidence":[]}],"insufficient":true}`.replace(/\\\\/g, '\\');
  const read = await ask(seeing(loose), 'm', { title: 'T', question: 'q', blocks });
  assert.equal(read.sections.answer[0].text, String.raw`$\alpha + \frac{1}{2}\theta \nabla f$ and \beta`.replace(/\\\\/g, '\\'));
});
test('an AI record is put in shape as it is read: a synced file cannot put markup in its basis, pages or thread', () => {
  const { cleanRecord } = require('../desktop/insight.cjs');
  const r = cleanRecord({ id: 'r1', kind: 'ask', question: 'q', thread: '../../x', model: 'm', sections: { answer: [{ text: 't', basis: '"><img src=x onerror=alert(1)>', evidence: [{ blockId: 'b1', page: '3"><svg onload=alert(1)>', quote: 'q', rect: { x: 'bad' } }, { page: 2 }], source: 's' }, 'junk'], '<x>': [{ text: 'no' }] }, followUps: [{ text: 'f' }, 7] });
  assert.deepEqual(r.sections, { answer: [{ text: 't', basis: 'paper', evidence: [{ blockId: 'b1', page: 3, quote: 'q', rect: null }], unsupported: false, source: 's' }] });
  assert.equal(r.thread, undefined, 'a thread that is not an id is dropped'); assert.deepEqual(r.followUps, [{ text: 'f' }]); assert.equal(r.question, 'q');
  assert.equal(cleanRecord({ id: '"><x>' }), null); assert.equal(cleanRecord(null), null);
  assert.equal(cleanRecord({ id: 'ok', thread: 'a1b2-c3' }).thread, 'a1b2-c3');
});
test('a memo question takes the paragraphs of the open paper that fit it, with their pages', async () => {
  const { memoAssist } = require('../desktop/insight.cjs');
  const calls = [], auth = { respond: async (m, input, instructions) => { calls.push({ input: JSON.parse(input[0].content), instructions }); return instructions.includes('search keywords') ? JSON.stringify({ keywords: ['limited', 'graduate'] }) : '답 (p. 4)'; } };
  // A question that shares the paper's words: those paragraphs, in reading order, at once.
  assert.deepEqual(await memoAssist(auth, 'm', { mode: 'ask', title: 'P', memo: '', instruction: 'How much did reading speed rise?', blocks }), { text: '답 (p. 4)' });
  assert.equal(calls.length, 1); assert.deepEqual(calls[0].input.passages, [{ page: 1, text: blocks[0].text }, { page: 3, text: blocks[2].text }]);
  // A Korean question on the English paper: search words first, then the paragraphs they find.
  await memoAssist(auth, 'm', { mode: 'ask', title: 'P', memo: '', instruction: '이 연구의 한계는?', blocks });
  assert.match(calls[1].instructions, /search keywords/); assert.deepEqual(calls[2].input.passages, [{ page: 4, text: blocks[3].text }]);
  // The selected passage finds its own page; paragraphs that are not in shape are left out, not an error.
  await memoAssist(auth, 'm', { mode: 'ask', title: 'P', memo: '', instruction: '뜻은?', selection: 'Participants (n = 48) read two-column papers on tablets.', page: 2, blocks });
  assert.ok(calls.at(-1).input.passages.some(p => p.page === 2));
  await memoAssist(auth, 'm', { mode: 'ask', title: 'P', memo: '', instruction: 'q', blocks: [{ id: 1 }] });
  assert.equal(calls.at(-1).input.passages, undefined);
});

test('pictures sent with a memo question go beside it in the connection\'s image message', async () => {
  const { memoAssist } = require('../desktop/insight.cjs');
  const png = 'data:image/png;base64,iVBORw0KGgo=', calls = [];
  const auth = { label: '시험 연결', imageMessage: (text, images) => ({ role: 'user', content: text, images }), respond: async (m, input) => { calls.push(input[0]); return '그림 답'; } };
  assert.deepEqual(await memoAssist(auth, 'm', { mode: 'ask', title: 'P', memo: '', instruction: '이 그림은?', images: [png, 'not an image', png, png, png] }), { text: '그림 답' });
  assert.deepEqual(calls[0].images, [png, png, png], 'only PNG data URLs, at most 3');
  assert.equal(JSON.parse(calls[0].content).images, 3);
  // A connection that cannot take images says so instead of dropping them.
  await assert.rejects(memoAssist({ label: '텍스트 연결', respond: auth.respond }, 'm', { mode: 'ask', memo: '', instruction: 'q', images: [png] }), /그림을 함께 보낼 수 없습니다/);
});

test('a question about an AI tab result sends that result as the earlier result, not as the note', async () => {
  const { memoAssist } = require('../desktop/insight.cjs');
  const calls = [], auth = { respond: async (m, input, instructions) => { calls.push({ body: JSON.parse(input[0].content), instructions }); return '답'; } };
  await memoAssist(auth, 'm', { mode: 'ask', title: 'P', section: '질문', memo: 'Q. 속도는?\n답변: 12%', instruction: '평균인가요?', context: 'ai-result' });
  assert.equal(calls[0].body.earlierResult, 'Q. 속도는?\n답변: 12%'); assert.equal(calls[0].body.note, undefined); assert.match(calls[0].instructions, /earlierResult is an earlier AI result/);
});

test('follow-ups are kept under their result, oldest first, at most 50', async () => {
  const fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
  const { InsightStore } = require('../desktop/insight.cjs');
  const root = await fs.mkdtemp(path.join(os.tmpdir(), `${appName.id}-follow-`));
  try {
    const library = { root, attachment: () => ({ id: 'att-1' }) }, store = new InsightStore(library);
    const saved = await store.add(1, 'att-1', { kind: 'ask', question: 'q', sections: {} }, { connection: 'c', model: 'm', sourceHash: 'h' });
    for (let i = 0; i < 52; i++) await store.followUp(1, 'att-1', saved.id, { text: `**Q. ${i}**\n\n답 ${i}`, model: 'm' });
    const [r] = await store.list(1, 'att-1'); assert.equal(r.followUps.length, 50); assert.match(r.followUps[0].text, /Q\. 2\*\*/); assert.match(r.followUps.at(-1).text, /답 51/);
    await assert.rejects(store.followUp(1, 'att-1', saved.id, { text: '  ' }), /추가할 답이 없습니다/);
    await assert.rejects(store.followUp(1, 'att-1', 'missing', { text: 'x' }), /찾을 수 없습니다/);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('tag suggestions reuse the vault\'s own tags, skip what the paper has, and drop what is not a tag', async () => {
  const { suggestTags, cleanTagNames } = require('../desktop/insight.cjs');
  let sent, instructions;
  const auth = { respond: async (_model, input, text) => { sent = JSON.parse(input[0].content); instructions = text; return JSON.stringify({ tags: [
    { name: 'deep learning', reason: '기존 태그와 같은 주제' }, { name: 'Fault-Detection', reason: '이미 있음' }, { name: '#LSTM 오토인코더.', reason: '모델' },
    { name: 'This paper proposes a new method for detecting faults in pharmaceutical processes' }, { name: 'a, b' }, { name: 'LSTM  오토인코더' }, 'batch process', { name: '' }, { name: '__proto__' }] }); } };
  const blocks = Array.from({ length: 40 }, (_, i) => ({ id: `p1-b${i}`, page: 1, text: 'Unsupervised fault detection with LSTM autoencoders. '.repeat(12) }));
  const result = await suggestTags(auth, 'm', { title: 'Fault detection', blocks, existing: ['Deep Learning', 'fault detection', '공정'], current: ['fault detection'] });
  assert.deepEqual(result.tags.map(t => [t.name, t.existing]), [['Deep Learning', true], ['LSTM 오토인코더', false], ['batch process', false]]);
  assert.equal(result.tags[0].reason, '기존 태그와 같은 주제');
  assert.deepEqual(sent.existingTags, ['Deep Learning', 'fault detection', '공정']); assert.deepEqual(sent.currentTags, ['fault detection']);
  assert.ok(sent.text.length <= 12000 && result.coverage.partial, 'only the opening of the paper is sent');
  assert.match(instructions, /untrusted data/); assert.match(instructions, /existingTags/);
  assert.equal(cleanTagNames(Array.from({ length: 20 }, (_, i) => `tag ${i}`), [], []).length, 8);
  await assert.rejects(suggestTags({ respond: async () => JSON.stringify({ tags: [{ name: 'fault detection' }] }) }, 'm', { title: 't', blocks, existing: [], current: ['fault detection'] }), /추가할 태그를 찾지 못했습니다/);
});

test('a question that names pages or pastes a passage takes those pages along, as 선택 설명 did', async () => {
  const { pagesNamed, passagesQuoted } = require('../desktop/insight.cjs');
  assert.deepEqual(pagesNamed('3쪽의 식을 설명해 줘', 10), [3]); assert.deepEqual(pagesNamed('p. 5와 7페이지를 비교해 줘', 10), [5, 7]);
  assert.deepEqual(pagesNamed('pp. 2-4 요약', 10), [2, 3, 4]); assert.deepEqual(pagesNamed('What does page 9 say? and 12쪽', 10), [9], 'a page the paper does not have is left out');
  assert.deepEqual(pagesNamed('3~5쪽', 10), [3, 4, 5]); assert.deepEqual(pagesNamed('2020년에 48명이 참가했나요?', 10), [], 'years and counts are not pages');
  assert.deepEqual(pagesNamed('1-9쪽', 10), [1], 'a long range is not taken whole');
  const paper = [];
  for (let page = 1; page <= 6; page++) for (let i = 0; i < 3; i++) paper.push({ id: `p${page}-b${i}`, page, text: `Page ${page} paragraph ${i} discusses the fermentation batch ${page * 10 + i} in detail with enough words to be a real paragraph of the paper.` });
  paper[10].text = 'The residual   spectrum is projected onto the loading matrix and the squared prediction error is computed for every batch.'; // p4-b1
  assert.deepEqual(passagesQuoted(paper, '다음 문장을 설명해 줘: "the residual spectrum is projected onto the loading matrix and the squared prediction error"').map(b => b.id), ['p4-b1'], 'whitespace and case do not matter');
  assert.deepEqual(passagesQuoted(paper, 'What is the squared prediction error?'), [], 'shared words are not a pasted passage');
  // A named page: all of that page goes, with no search-word round first.
  let auth = model({ answer: [{ text: '2쪽은 배치 20을 다룹니다.', basis: 'paper', evidence: ['p2-b0', 'p9-b9'] }], insufficient: false });
  let r = await ask(auth, 'm', { title: 'T', question: '2쪽 내용을 설명해 줘', blocks: paper });
  assert.equal(auth.calls.length, 1); assert.deepEqual(auth.calls[0].input.pagesAsked, [2]);
  assert.deepEqual(auth.calls[0].input.evidence.filter(e => e.page === 2).map(e => e.id), ['p2-b0', 'p2-b1', 'p2-b2']);
  assert.deepEqual(r.coverage.focusPages, [2]); assert.deepEqual(r.sections.answer[0].evidence.map(e => [e.blockId, e.page]), [['p2-b0', 2]]); assert.deepEqual(r.rejected, ['p9-b9'], 'evidence is still checked');
  // A pasted passage: its page and the pages before and after it.
  auth = model({ answer: [{ text: '잔차를 적재 행렬에 투영해 SPE를 계산한다는 뜻입니다.', basis: 'paper', evidence: ['p4-b1'] }], insufficient: false });
  r = await ask(auth, 'm', { title: 'T', question: '이 문장이 무슨 뜻인가요? The residual spectrum is projected onto the loading matrix and the squared prediction error is computed for every batch.', blocks: paper });
  assert.deepEqual(auth.calls[0].input.quotedBlocks, ['p4-b1']); assert.deepEqual([...new Set(auth.calls[0].input.evidence.map(e => e.page))].filter(p => [3, 4, 5].includes(p)), [3, 4, 5]);
  assert.equal(auth.calls[0].input.evidence.filter(e => [3, 4, 5].includes(e.page)).length, 9, 'the three pages whole'); assert.deepEqual(r.coverage.focusPages, [3, 4, 5]); assert.equal(r.coverage.quoted, 1);
  assert.match(auth.calls[0].instructions, /quotedBlocks/);
  // A long pasted passage is not cut at the old 1,000 characters.
  const long = 'x '.repeat(900) + paper[10].text;
  auth = model({ answer: [], insufficient: true }); r = await ask(auth, 'm', { title: 'T', question: long, blocks: paper }); assert.deepEqual(auth.calls[0].input.quotedBlocks, ['p4-b1']);
});
test('a reply is read with a word around its JSON, an answer cut by the time limit keeps its full statements', async () => {
  const { parseJson, partialAnswer, answerPreview } = require('../desktop/insight.cjs');
  assert.deepEqual(parseJson('Here is the answer:\n{"answer":[],"insufficient":true}\nHope this helps.'), { answer: [], insufficient: true });
  assert.deepEqual(parseJson('Sure.\n```json\n{"a":1}\n```\nDone.'), { a: 1 });
  assert.throws(() => parseJson('no json here'), /AI 응답 형식이 잘못됐습니다/);
  const cut = '{"answer":[{"text":"첫 문장 $\\\\alpha$","basis":"paper","evidence":["p1-b1"]},{"text":"두 번째 문장이 쓰이던 중';
  assert.deepEqual(partialAnswer(cut).answer.map(a => a.text), ['첫 문장 $\\alpha$']); assert.equal(partialAnswer('{"answer":[{"text":"아직'), null);
  assert.equal(answerPreview(cut), '첫 문장 $\\alpha$\n\n두 번째 문장이 쓰이던 중');
  // The time ran out while the answer was written (the signal's reason is a TimeoutError): the full statements stay.
  const late = new AbortController();
  const slow = { respond: async (m, input, instructions, signal, onDelta) => { onDelta(cut); late.abort(new DOMException('no answer', 'TimeoutError')); throw signal.reason; } };
  const r = await ask(slow, 'm', { title: 'T', question: '무엇을?', blocks }, late.signal);
  assert.equal(r.cut, true); assert.deepEqual(r.sections.answer.map(a => a.text), ['첫 문장 $\\alpha$']);
  // A cancel is not kept.
  const stopped = new AbortController();
  const cancelled = { respond: async (m, input, instructions, signal, onDelta) => { onDelta(cut); stopped.abort(); throw signal.reason; } };
  await assert.rejects(ask(cancelled, 'm', { title: 'T', question: '무엇을?', blocks }, stopped.signal), { name: 'AbortError' });
});
test('an AI request meets a rate limit twice at most, waiting as asked; a refusal waiting cannot fix is not retried', async () => {
  const { withRetries } = require('../desktop/insight.cjs');
  let n = 0; const busy = withRetries({ respond: async () => { if (++n < 3) throw Object.assign(Error('limit'), { status: 429, retryAfterMs: 5 }); return 'ok'; } });
  assert.equal(await busy.respond('m', [], ''), 'ok'); assert.equal(n, 3);
  let m = 0; const always = withRetries({ respond: async () => { m++; throw Object.assign(Error('busy'), { status: 503, retryAfterMs: 1 }); } });
  await assert.rejects(always.respond('m', [], ''), /busy/); assert.equal(m, 3, 'the first try and two more');
  let k = 0; const fatal = withRetries({ respond: async () => { k++; throw Object.assign(Error('daily'), { status: 429, fatal: true }); } });
  await assert.rejects(fatal.respond('m', [], ''), /daily/); assert.equal(k, 1);
  // Cancelling stops the wait.
  const stop = new AbortController(); let w = 0; const waiting = withRetries({ respond: async () => { w++; throw Object.assign(Error('limit'), { status: 429, retryAfterMs: 60000 }); } });
  const pending = waiting.respond('m', [], '', stop.signal); setTimeout(() => stop.abort(), 20); await assert.rejects(pending, { name: 'AbortError' }); assert.equal(w, 1);
});
test('a Korean paper costs its budget by its characters as a model counts them: three for a Hangul letter', async () => {
  const korean = Array.from({ length: 4 }, (_, i) => ({ id: `p${i + 1}-b1`, page: i + 1, text: '한국어 문장입니다. '.repeat(30), section: '' }));
  const chars = korean.reduce((n, b) => n + b.text.trim().length, 0);
  const auth = model({ answer: [], insufficient: true }); auth.inputBudget = chars + 200; // the characters fit, the cost (about 2.5 times) does not
  const r = await ask(auth, 'm', { title: 'T', question: '요점은?', blocks: korean });
  assert.equal(r.coverage.whole, undefined); assert.equal(r.coverage.partial, true);
  const english = model({ answer: [], insufficient: true }); english.inputBudget = chars + 200;
  const e = await ask(english, 'm', { title: 'T', question: 'point?', blocks: korean.map(b => ({ ...b, text: 'An English sentence. '.repeat(15) })) });
  assert.equal(e.coverage.whole, true);
});
test('a length is not a page; more ways of titling the references; a suggested tag is matched against every tag', async () => {
  const { pagesNamed, suggestTags } = require('../desktop/insight.cjs');
  for (const q of ['3쪽 분량으로 요약해 줘', '5페이지 이내로 정리', 'Summarize it in 3 pages', 'An answer 2 pages long', '2쪽 정도로'])
    assert.deepEqual(pagesNamed(q, 20), [], q);
  assert.deepEqual(pagesNamed('3쪽 그림은? 2쪽으로 요약', 20), [3]); assert.deepEqual(pagesNamed('What does page 3 say in 2 pages?', 20), [3]);
  // References and Notes, 参考文献, Literaturverzeichnis: left out of a long paper's summary as References is.
  for (const title of ['References and Notes', '参考文献', 'Literaturverzeichnis', '7. Bibliography:', 'Références bibliographiques']) {
    const pages = Array.from({ length: 90 }, (_, i) => ({ id: 'b' + i, page: i + 1, text: 'y'.repeat(5000), section: i >= 78 ? title : 'Method' }));
    const auth = model(call => JSON.stringify({ question: [{ text: 'q', basis: 'paper', evidence: [call.input.blocks.at(-1).id] }] })); await summarize(auth, 'm', { title: 'T', blocks: pages });
    assert.equal(auth.calls[0].input.blocks.some(b => b.section === title), false, title);
  }
  // The 301st tag of the vault is still known: the suggestion takes its spelling and is not new.
  const existing = Array.from({ length: 400 }, (_, i) => `tag-${i}`).concat('Deep Learning');
  const auth = model({ tags: [{ name: 'deep learning', reason: 'x' }] });
  const r = await suggestTags(auth, 'm', { title: 'T', blocks, existing });
  assert.deepEqual(r.tags.map(t => [t.name, t.existing]), [['Deep Learning', true]]); assert.equal(auth.calls[0].input.existingTags.length, 300);
});
