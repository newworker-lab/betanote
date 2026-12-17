/* The 요약 tab's AI 요약 (source-linked, into the four summary parts) and the AI tab: a conversation with the paper.
   Like the memo AI: a question box, the 연결·모델 chip under it, and a request sent with the chip's choice when the
   user sends it (질문 보내기, AI 요약); what goes is said in the chip's note and in ⓘ, and 취소 stops it. */
const insightSections={question:'연구 질문',method:'방법',result:'결과',limitation:'한계',contribution:'기여',explanation:'설명',answer:'답변'}; // i18n:keep — the names in the text sent to the AI (insightText); the screen uses sectionLabel()
const sectionLabel=key=>({question:tr('연구 질문'),method:tr('방법'),result:tr('결과'),limitation:tr('한계'),contribution:tr('기여'),explanation:tr('설명',null,'section'),answer:tr('답변')})[key];
const kindLabel=kind=>({summary:tr('AI 요약'),explain:tr('선택 설명'),ask:tr('질문')})[kind]??kind;
const insightState={results:new Map(),blocks:new Map(),busy:null,selection:null,error:'',open:null,heights:new Map(),thread:new Map(),draft:new Map(),sentMemo:new Map(),summaryForm:false,summaryRequest:new Map(),threadsOpen:false,chatToEnd:false};
const SUMMARY_NOTE=tr('AI 요약은 논문을 연구 질문 · 방법 · 결과 · 한계 · 기여로 나눠 요약합니다. 네 칸이 모두 비어 있으면 받는 즉시 그 칸에 들어가고, 글이 있으면 그대로 두며 아래 AI 요약 기록의 ‘요약 칸에 넣기’로 넣을 수 있습니다. ‘메모로 저장’을 누르면 새 메모가 됩니다. 칸 하나를 두고 묻거나 고치려면 그 칸의 AI 단추(✦)를 쓰세요. 근거 쪽 번호를 누르면 원문 위치로 이동합니다. 논문에 대해 자유롭게 물으려면 AI 탭을 쓰세요.');
paths.chatHistory='M3 12a9 9 0 1 0 3-6.7 M3 4v5h5 M12 7v5l3 2';
paths.info='M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v5.5 M11.3 7.8a.7.7 0 1 0 1.4 0a.7.7 0 1 0-1.4 0';
const basePanelInsight=panel;
panel=function(){
  const html=basePanelInsight();
  if(state.tab==='요약')return html.replace('<div class="memo-tab summary-tab">',()=>insightPanel()+'<div class="memo-tab summary-tab">').replace('<div class="saved" id="saved"',()=>insightResultsPanel()+'<div class="saved" id="saved"'); // i18n:keep — tab value
  if(state.tab==='AI'){insightState.chatToEnd=true;requestAnimationFrame(chatScrollEnd);queueMicrotask(()=>insightPrefetch().catch(error=>globalThis.quietError?.('ai-prefetch',error)));return html.replace('<!--insight-chat-->',()=>insightChat());}
  return html;
};
// This paper's AI records are read once per visit; a failed read shows once and waits for the next visit.
function insightLoad(key){const results=insightState.results.get(key);if(!results&&!insightState.loading?.has(key)){(insightState.loading||=new Set()).add(key);queueMicrotask(()=>runDesktop(loadInsights)());}return results;}
function insightPanel(){
  const key=targetKey();insightLoad(key);
  const busy=insightState.busy?.key===key,blocked=recordsUnreadable();
  // In the 요약 tab: the AI 요약 icon in the tab's head line (insightSummaryButton) opens this form — what is asked of
  // the summary (optional), ⓘ, send, and the 연결·모델 chip under it. Nothing is sent until send is pressed. Its
  // results, the AI 요약 기록, are listed under the parts by insightResultsPanel.
  const form=insightState.summaryForm&&!busy&&!blocked?`<form class="insight-summary-form note-ai-composer" data-insight-summary><textarea id="insight-summary-request" rows="2" title="${tr('Enter로 보내고 Shift+Enter로 줄을 바꿉니다')}" placeholder="${tr('요청 사항 (선택) · 예: 방법을 자세히, 한계를 중심으로')}" aria-label="${tr('AI 요약 요청 사항')}">${esc(insightState.summaryRequest.get(key)||'')}</textarea><div class="note-ai-composer-bar"><span class="insight-info"><button type="button" class="insight-info-button" data-insight-info aria-label="${tr('AI 결과 안내')}" aria-expanded="false" aria-describedby="insight-info-tip">${icon('info')}</button><span class="insight-info-tip" id="insight-info-tip" role="tooltip">${SUMMARY_NOTE}</span></span><button type="button" class="composer-icon composer-send" data-action="ai-summary" title="${tr('AI 요약 보내기 (Enter)')}" aria-label="${tr('AI 요약 보내기')}">${icon('composerSend')}</button></div></form><div class="insight-under">${insightChip()}</div>`:'';
  return `<section class="insight-panel" data-insight-key="${esc(key)}">${form}${busy?`<p class="insight-status" role="status">${esc(insightState.busy.message)} <button class="secondary small" data-action="ai-cancel">${tr('취소')}</button></p>`:''}${insightState.error?`<p class="insight-status error" role="alert">${esc(insightState.error)}</p>`:''}</section>`;
}
// The AI 요약 icon of the 요약 tab's head line: it opens and closes the form above.
function insightSummaryButton(){
  const busy=insightState.busy?.key===targetKey(),blocked=recordsUnreadable(),open=Boolean(insightState.summaryForm)&&!busy&&!blocked;
  return `<button type="button" class="row-more head-tool memo-ai-button ai-pill" data-action="ai-summary-open" aria-expanded="${open}" aria-pressed="${open}" ${busy||blocked?'disabled':''} title="${blocked?tr('이 자료의 AI 기록 파일을 읽을 수 없어 AI 요청을 보내지 않습니다.'):tr('AI 요약')}" aria-label="${tr('AI 요약')}">${icon('memoAi')}<span class="ai-label">${tr('AI 요약')}</span></button>`;
}
document.addEventListener('input',event=>{if(event.target.id==='insight-summary-request')insightState.summaryRequest.set(targetKey(),event.target.value);});
document.addEventListener('keydown',event=>{if(event.target.id==='insight-summary-request'&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();document.querySelector('.insight-summary-form [data-action="ai-summary"]')?.click();}});
document.addEventListener('submit',event=>{if(event.target.closest?.('[data-insight-summary]'))event.preventDefault();});
// The 연결·모델 chip (modelField, as the memo AI's): the lists are loaded once quietly when the tab is first drawn, and
// again (opening the connection settings when there is none) when something is sent. Its choice stays while the panel
// is drawn again; the wide question's chip (ask-model-wide) and this one show the same choice.
const offeredChoice=(groups,c)=>c&&groups.some(g=>g.id===c.connection&&g.models.some(m=>m.id===c.model))?c:null;
const insightChoice=groups=>offeredChoice(groups,insightState.model)||offeredChoice(groups,chosenModel('ask-model'))||aiPreferredChoice(groups);
function insightChip(){
  // A connection added or taken away in the settings shows the next time the tab is drawn (at most every 15 s).
  if(!(insightState.modelsAt>Date.now()-15000)){insightState.modelsAt=Date.now();modelGroups({onRefresh:refreshInsightChip}).then(list=>{const shown=chip=>JSON.stringify(shownGroups(chip).map(g=>[g.id,g.models.map(m=>m.id)]));if(list.some(g=>g.models.length)&&shown(list)!==shown(modelGroupsShown)){modelGroupsShown=list;refreshInsightChip();}}).catch(error=>globalThis.quietError?.('insight-models',error));}
  const groups=shownGroups(modelGroupsShown);
  if(!groups.length){
    return `<div class="model-chip-row"><button type="button" class="note-ai-chip" data-insight-models aria-haspopup="menu"><span class="note-ai-chip-model">${tr('모델 선택')}</span>${icon('chipDown')}</button></div>`;
  }
  queueMicrotask(()=>{if(document.querySelector('#ask-model'))showModelNotice('ask-model');});
  return modelField('ask-model',modelGroupsShown,insightChoice(modelGroupsShown));
}
function refreshInsightChip(){const box=document.querySelector('.reader-panel .insight-under');if(box)box.innerHTML=insightChip();}
// Before the lists are here the chip loads them (the settings open when no connection is set), then opens its list.
async function insightModelsNow(){const groups=await readyModelGroups({onRefresh:refreshInsightChip});if(!groups)return;refreshInsightChip();document.querySelector('[data-model-chip="ask-model"]')?.click();}
document.addEventListener('click',event=>{if(event.target.closest?.('[data-insight-models]'))runDesktop(insightModelsNow)();});
document.addEventListener('change',event=>{const id=event.target.id;if(id!=='ask-model'&&id!=='ask-model-wide')return;insightState.model=chosenModel(id);if(id==='ask-model-wide')refreshInsightChip();});
function insightResultsPanel(){
  const all=insightState.results.get(targetKey()),results=all?.filter(r=>r.kind!=='ask');
  return `<section class="insight-results-panel"><div class="memo-head"><h3>${tr('AI 요약 기록')}${results?.length?` <span class="count">${results.length}</span>`:''}</h3></div><div class="insight-results">${results?results.map(insightCard).join('')||`<p class="small muted">${tr('아직 AI 요약이 없습니다. 위의 AI 요약 아이콘을 누르세요.')}</p>`:insightState.unreadable?.has(targetKey())?`<p class="insight-status error" role="alert">${esc(insightState.unreadable.get(targetKey()))}</p>`:`<p class="small muted">${tr('불러오는 중…')}</p>`}</div></section>`;
}
// Like memos: every result shows as its title and one line until it is chosen; the chosen one opens,
// with a corner to change its height and ⤢ to read it large.
const ownTitle=r=>typeof r?.title==='string'?r.title.trim():'';
function insightDefaultTitle(r){const kind=kindLabel(r.kind);return r.kind==='explain'&&r.page?tr('{kind} · {page}쪽',{kind,page:r.page}):kind;}
function insightTitle(r){return ownTitle(r)||insightDefaultTitle(r);}
// A conversation's name: the one given to it (kept on its first question), or its first question.
const chatTitle=turns=>turns.length?ownTitle(turns[0])||oneLine(turns[0].question,60):tr('새 대화');
function insightLine(r){return r.kind==='ask'?'Q. '+String(r.question||'').replace(/\s+/g,' '):r.kind==='explain'?(r.selection||r.translation||''):(Object.values(r.sections||{}).flat()[0]?.text||'');}
// A statement as text with its marks and LaTeX math drawn ($...$, as in memos); plain text where the renderer is missing.
const claimHtml=text=>{try{return typeof renderInlineMarkdown==='function'?renderInlineMarkdown(text):esc(text);}catch(error){globalThis.quietError?.('claim-markdown',error);return esc(text);}};
// A result's statements: whether the paper says it, its pages (a click opens the place), and a source for background knowledge.
// Values from a record go in as checked: the basis is one of two words, a page a number (records are files, which a
// synced folder can bring from another PC).
const basisClass=c=>c?.basis==='model'?'model':'paper',pageNumber=e=>Math.max(1,Math.min(9999,Number.parseInt(e?.page,10)||1));
const claimItems=(r,list)=>list.map(c=>`<li class="${c.unsupported?'unsupported':''}"><span class="basis ${basisClass(c)}">${c.basis==='model'?tr('모델 해석'):tr('원문 진술')}</span> <span class="claim-text">${claimHtml(c.text)}</span> ${c.evidence.map(e=>`<button class="evidence" data-evidence="${esc(r.id)}|${esc(e.blockId)}" title="${esc(e.quote)}">p.${pageNumber(e)}</button>`).join('')}${c.source?` <span class="claim-source">${tr('출처: {source}',{source:esc(c.source)})}</span>`:''}${c.unsupported?`<span class="pill amber">${tr('근거 부족')}</span>`:''}</li>`).join('');
// What a question's answer was asked with: the pages it pointed at, and the whole paper or how many paragraphs.
function askScope(r){const cov=r.coverage||{};return (cov.focusPages?.length?(cov.quoted?tr('붙여 넣은 문장이 있는 {pages}쪽 본문 포함',{pages:cov.focusPages.join('·')}):tr('{pages}쪽 본문 포함',{pages:cov.focusPages.join('·')}))+' · ':'')+(cov.whole?tr('전체 {total}쪽',{n:cov.totalPages,total:cov.totalPages}):tr('문단 {n}개 (전체 {total}쪽 중)',{n:cov.blocks||0,total:cov.totalPages||'?'}))+(cov.pageImages?' · '+(cov.imagePages?.length?tr('질문과 가까운 쪽 그림 {n}장(한 번에 보낼 수 있는 만큼)',{n:cov.pageImages}):tr('쪽 그림 {n}장',{n:cov.pageImages})):'')+(cov.imagesLeft==='refused'?' · '+tr('이 모델은 그림을 받지 않아 글만 보냈습니다'):'')+(r.cut?' · '+tr('시간이 다 되어 끊긴 답(다 쓴 문장만 남김)'):'');}
function insightBody(r){
  const cov=r.coverage||{},scope=r.kind==='ask'?askScope(r):r.kind==='explain'?tr('{page}쪽 선택 + 인접 쪽',{page:r.page}):(cov.partial?tr('일부만 처리: {done}/{total}쪽 · 전체 요약 아님',{done:cov.pages?.length||0,total:cov.totalPages}):tr('전체 {total}쪽',{n:cov.totalPages,total:cov.totalPages}))+(cov.referencesLeft?' · '+tr('참고문헌 제외'):'');
  const hash=insightState.hash?.key===targetKey()?insightState.hash.value:null,stale=hash&&r.sourceHash!==hash;
  const sections=Object.entries(r.sections||{}).filter(([,list])=>list.length).map(([key,list])=>`<h4>${esc(sectionLabel(key)||key)}</h4><ul>${claimItems(r,list)}</ul>`).join('');
  return `<p class="small muted">${esc(r.model)} · ${esc(scope)}${stale?` · <b>${tr('원문이 바뀌어 위치 확인 필요')}</b>`:''}</p>${r.question?`<p class="insight-q">Q. ${esc(r.question)}</p>`:''}${r.selection?`<blockquote>${esc(r.selection)}</blockquote>`:''}${r.translation?`<p><span class="basis paper">${tr('번역')}</span> ${esc(r.translation)}</p>`:''}${r.insufficient?`<p class="pill amber">${Object.values(r.sections||{}).flat().length?tr('논문에는 직접적인 답이 없어, ‘모델 해석’ 부분은 그 분야의 일반 지식으로 답했습니다.'):tr('이 자료의 내용으로는 답할 근거가 부족합니다.')}</p>`:''}${sections}${r.rejected?.length?`<p class="small muted">${tr('존재하지 않는 근거 {n}개는 제외했습니다.',{n:r.rejected.length})}</p>`:''}${r.followUps?.length?`<h4>${tr('이어서 물은 질문')}</h4>${r.followUps.map(f=>`<div class="insight-follow md">${renderNote(f.text)}</div>`).join('')}`:''}<footer>${r.kind==='summary'?`<button class="secondary small" data-ai-fill="${esc(r.id)}" title="${tr('연구 질문 · 방법 · 결과 · 한계 칸 뒤에 덧붙입니다(기여는 결과 칸에)')}">${tr('요약 칸에 넣기')}</button>`:''}<button class="secondary small" data-ai-adopt="${esc(r.id)}" title="${tr('이 결과를 새 메모로 저장합니다')}">${tr('메모로 저장')}${r.adoptions?.length?` (${r.adoptions.length})`:''}</button></footer>`;
}
function insightCard(r){
  const open=r.id===insightState.open,title=insightTitle(r),when=new Date(r.createdAt);
  // The memo cards' order: 접기 · AI · 넓게 보기 · 새 창 · 휴지통; a closed card keeps AI under ⋯ (넓게 보기 · 새 창 · 휴지통 · ⋯).
  const aiTool=`<button type="button" class="row-more memo-ai-button" data-insight-ai="${esc(r.id)}" title="${tr('AI에게 이어서 묻기')}" aria-label="${tr('{name} AI에게 이어서 묻기',{name:esc(title)})}">${icon('memoAi')}</button>`;
  const tools=`<span class="memo-actions">${open?`<button type="button" class="row-more" data-insight-fold title="${tr('접기 (Esc)')}" aria-label="${tr('{name} 접기',{name:esc(title)})}">${icon('memoFold')}</button>`:''}${open?aiTool:cardUnder(aiTool)}<button type="button" class="row-more" data-insight-wide="${esc(r.id)}" title="${tr('넓게 보기')}" aria-label="${tr('{name} 넓게 보기',{name:esc(title)})}">${icon('expand')}</button><button type="button" class="row-more" data-insight-window="${esc(r.id)}" title="${tr('새 창에서 보기')}" aria-label="${tr('{name} 새 창에서 보기',{name:esc(title)})}">${icon('newWindow')}</button><button type="button" class="row-more" data-ai-remove="${esc(r.id)}" title="${tr('삭제')}" aria-label="${tr('{name} 삭제',{name:esc(title)})}">${icon('trash')}</button></span>`;
  const head=`<header class="memo-card-head">${open?`<input class="memo-title" data-insight-title="${esc(r.id)}" value="${esc(ownTitle(r))}" placeholder="${esc(insightDefaultTitle(r))}" maxlength="200" aria-label="${tr('AI 결과 제목')}">`:`<strong>${esc(title)}</strong>`}<small class="muted" title="${esc(when.toLocaleString(appI18n.uiLocale()))}">${esc(when.toLocaleDateString(appI18n.uiLocale()))}</small>${tools}</header>`;
  if(open){const h=insightState.heights.get(r.id);return `<article class="insight-card open" data-insight="${esc(r.id)}" tabindex="-1">${head}<div class="note-box resize-only insight-box"><div class="insight-body"${h?` style="height:${h}px;max-height:none"`:''}>${insightBody(r)}</div><button type="button" class="note-grip" data-insight-grip="${esc(r.id)}" data-resize-only title="${tr('끌어서 높이 조절')}" aria-label="${tr('{name} 높이 조절',{name:esc(title)})}">${icon('resize')}</button></div></article>`;}
  const line=insightLine(r);
  return `<article class="insight-card" data-insight="${esc(r.id)}" tabindex="0" role="button" aria-label="${tr('{name} 열기',{name:esc(title)})}">${head}<div class="memo-glance"><div class="memo-line">${line?esc(line):`<span class="muted">${tr('비어 있음')}</span>`}</div></div></article>`;
}
function refreshInsightPanel(){
  const head=document.querySelector('.insight-panel');if(head)head.outerHTML=insightPanel();
  document.querySelectorAll('[data-action="ai-summary-open"]').forEach(b=>{const had=document.activeElement===b;b.outerHTML=insightSummaryButton();if(had)document.querySelector('[data-action="ai-summary-open"]')?.focus();});
  const list=document.querySelector('.insight-results-panel');if(list)list.outerHTML=insightResultsPanel();
  refreshChatWide();refreshChatWindows();
  const chat=document.querySelector('.insight-chat');if(!chat)return;
  questionDragged(chat.querySelector('#insight-question'));
  const box=chat.querySelector('#insight-question'),keep=box&&document.activeElement===box&&chat.dataset.insightKey===targetKey()?{start:box.selectionStart,end:box.selectionEnd}:null;
  const scroller=chat.closest('.reader-panel'),top=scroller?.scrollTop,atEnd=scroller&&scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<48;
  chat.outerHTML=insightChat();
  const next=document.querySelector('#insight-question');if(next){growQuestion(next);if(keep&&!next.disabled){next.focus();next.setSelectionRange(keep.start,keep.end);}}
  if(scroller){if(insightState.chatToEnd||atEnd)chatScrollEnd(true);else scroller.scrollTop=top;}
}
// ---- The AI tab: a conversation with the paper ----
// Each question and its answer is one record; the records of a conversation share a thread id (one asked before
// conversations is a conversation of its own). The main process sends a conversation's earlier turns with the next
// question (insight.cjs turnsOf), after the paper. The latest conversation shows when the tab opens; 새 대화 starts
// one without the earlier turns, and 지난 대화 lists the others to go back to.
const threadOf=r=>r.thread||r.id;
const oneLine=(text,n)=>{const line=String(text||'').replace(/\s+/g,' ').trim();return line.length>n?line.slice(0,n-1)+'…':line;};
function insightThreads(list){
  const byId=new Map();for(const r of list||[])if(r.kind==='ask'){const id=threadOf(r);if(!byId.has(id))byId.set(id,[]);byId.get(id).push(r);}
  return [...byId].map(([id,turns])=>{turns.sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)));return {id,turns,last:turns.at(-1).createdAt};}).sort((a,b)=>String(b.last).localeCompare(String(a.last)));
}
// The conversation shown: the one chosen (or being asked in), else the latest; '' is a new one with nothing asked yet.
function chatThread(key,threads){
  const chosen=insightState.thread.get(key);if(chosen===undefined)return threads[0]?.id||'';
  return threads.some(t=>t.id===chosen)||insightState.busy?.key===key&&insightState.busy.thread===chosen?chosen:'';
}
function chatTurn(r){
  const hash=insightState.hash?.key===targetKey()?insightState.hash.value:null,stale=hash&&r.sourceHash!==hash,claims=r.sections?.answer||[];
  return `<article class="chat-turn" data-insight="${esc(r.id)}"><div class="chat-q">${esc(r.question)}</div><div class="chat-a">${r.insufficient?`<p class="pill amber">${claims.length?tr('논문에는 직접적인 답이 없어, ‘모델 해석’ 부분은 그 분야의 일반 지식으로 답했습니다.'):tr('이 자료의 내용으로는 답할 근거가 부족합니다.')}</p>`:''}${claims.length?`<ul>${claimItems(r,claims)}</ul>`:''}${r.followUps?.length?r.followUps.map(f=>`<div class="insight-follow md">${renderNote(f.text)}</div>`).join(''):''}<footer class="chat-meta"><span class="small muted">${esc(r.model)} · ${esc(askScope(r))}${stale?` · <b>${tr('원문이 바뀌어 위치 확인 필요')}</b>`:''}</span><span class="chat-actions"><button type="button" class="row-more chat-wide" data-chat-wide="${esc(r.id)}" title="${tr('크게 보기')}" aria-label="${tr('이 질문과 답 크게 보기')}">${icon('expand')}</button><button type="button" class="chat-memo" data-chat-memo="${esc(r.id)}" title="${tr('메모로 보내기 (답의 글을 골라 누르면 고른 부분만)')}">${icon('memoAdd')}<span>${tr('메모로')}</span></button><button type="button" class="row-more" data-ai-remove="${esc(r.id)}" title="${tr('삭제')}" aria-label="${tr('이 질문과 답 삭제')}">${icon('trash')}</button></span></footer></div></article>`;
}
// What a paper's conversation shows now: the records, the conversation chosen and its turns, a question being asked.
function chatState(key,thread=null){
  const results=insightLoad(key),busy=insightState.busy?.key===key?insightState.busy:null,blocked=recordsUnreadable();
  const threads=insightThreads(results),current=thread??chatThread(key,threads),turns=threads.find(t=>t.id===current)?.turns||[],asking=busy?.kind==='ask'&&busy.thread===current;
  return {results,busy,blocked,threads,current,turns,asking};
}
// The conversation itself (its turns, the one being answered, a notice): the same in the panel and in the large view.
function chatThreadInner(key,s=chatState(key)){
  const {results,busy,turns,asking}=s;
  const pending=asking?`<article class="chat-turn pending"><div class="chat-q">${esc(busy.question)}</div><div class="chat-a"><p class="small" role="status"><span class="chat-progress">${esc(liveStatus(busy))}</span> <button class="secondary small" data-action="ai-cancel">${tr('취소')}</button></p><div class="chat-live">${esc(busy.progress?.preview||'')}</div></div></article>`:'';
  const status=busy&&!asking?`<p class="insight-status" role="status">${esc(busy.message)}${busy.kind?` <button class="secondary small" data-action="ai-cancel">${tr('취소')}</button>`:''}</p>`:'';
  const unreadable=insightState.unreadable?.get(key);
  const thread=unreadable?`<p class="insight-status error" role="alert">${esc(unreadable)}</p>`:!results?`<p class="small muted">${tr('불러오는 중…')}</p>`:turns.length||pending?turns.map(chatTurn).join(''):`<p class="chat-empty">${tr('이 논문에 무엇이든 물어보세요. 답에는 근거 쪽이 붙고, 이어서 물으면 앞의 대화를 이어받습니다.')}</p>`;
  return `${thread}${pending}${status}${insightState.error?`<p class="insight-status error" role="alert">${esc(insightState.error)}</p>`:''}`;
}
function insightChat(){
  const key=targetKey(),s=chatState(key),{busy,blocked,threads,current,turns,asking}=s;
  const head=`<div class="chat-head">${turns.length?`<input class="memo-title chat-title" data-chat-title="${esc(turns[0].id)}" value="${esc(ownTitle(turns[0]))}" placeholder="${esc(oneLine(turns[0].question,60))}" title="${esc(turns[0].question||'')}" maxlength="200" aria-label="${tr('대화 제목')}">`:`<strong class="chat-title">${tr('새 대화')}</strong>`}<span class="chat-tools"><button type="button" class="row-more head-tool" data-chat-threads aria-expanded="${insightState.threadsOpen&&threads.length?'true':'false'}" title="${tr('지난 대화')}" aria-label="${tr('지난 대화 {n}개',{n:threads.length})}" ${threads.length?'':'disabled'}>${icon('chatHistory')}</button><button type="button" class="row-more head-tool" data-chat-memo="" title="${tr('이 대화를 메모로 보내기')}" aria-label="${tr('이 대화를 메모로 보내기')}" ${turns.length?'':'disabled'}>${icon('memoAdd')}</button><button type="button" class="row-more head-tool" data-chat-new title="${tr('새 대화')}" aria-label="${tr('새 대화')}" ${turns.length&&!asking?'':'disabled'}>${icon('plus')}</button><button type="button" class="row-more head-tool" data-chat-window title="${tr('새 창에서 보기')}" aria-label="${tr('이 대화 새 창에서 보기')}">${icon('newWindow')}</button></span></div>`;
  const list=insightState.threadsOpen&&threads.length?`<div class="chat-threads" role="list" aria-label="${tr('지난 대화')}">${threads.map(t=>`<button type="button" role="listitem" class="chat-thread-item${t.id===current?' active':''}" data-chat-thread="${esc(t.id)}"><span>${esc(ownTitle(t.turns[0])||oneLine(t.turns[0].question,80))}</span><small class="muted">${esc(new Date(t.last).toLocaleDateString(appI18n.uiLocale()))} · ${tr('질문 {n}개',{n:t.turns.length})}</small></button>`).join('')}</div>`:'';
  const draft=insightState.draft.get(key)||'';
  const compose=`<form class="insight-ask note-ai-composer" data-insight-ask><textarea id="insight-question" rows="2" title="${tr('Enter로 보내고 Shift+Enter로 줄을 바꿉니다. 쪽 번호(예: 3쪽, p. 5)를 적거나 원문 문장을 붙여 넣으면 그 쪽의 본문을 먼저 봅니다')}" placeholder="${turns.length?tr('이어서 묻기 · 앞의 대화를 이어받습니다'):tr('논문 전체에 질문하기 · 쪽 번호나 원문 문장을 넣어도 됩니다')}" aria-label="${tr('이 자료에 질문')}" ${busy?'disabled':''}>${esc(draft)}</textarea><div class="note-ai-composer-bar"><button type="button" class="composer-icon" data-insight-ask-wide title="${tr('넓게 쓰기')}" aria-label="${tr('질문 넓게 쓰기')}" ${busy?'disabled':''}>${icon('expand')}</button><button class="composer-icon composer-send" title="${blocked?tr('이 자료의 AI 기록 파일을 읽을 수 없어 AI 요청을 보내지 않습니다.'):tr('보내기 (Enter · 줄바꿈은 Shift+Enter)')}" aria-label="${tr('질문 보내기')}" ${busy||blocked?'disabled':''}>${icon('composerSend')}</button></div></form><div class="insight-under">${insightChip()}</div>`;
  queueMicrotask(()=>{const box=document.querySelector('#insight-question');if(box)growQuestion(box);});
  return `<section class="insight-chat" data-insight-key="${esc(key)}">${head}${list}<div class="chat-thread">${chatThreadInner(key,s)}</div><div class="chat-compose">${compose}</div></section>`;
}
// The conversation's end (the newest turn and the box) is in view when the tab opens and after a question or answer.
function chatScrollEnd(now=false){const run=()=>{const scroller=document.querySelector('.insight-chat')?.closest('.reader-panel');if(scroller&&insightState.chatToEnd){scroller.scrollTop=scroller.scrollHeight;insightState.chatToEnd=false;}};if(now===true)run();else requestAnimationFrame(run);}
// A question goes in the conversation shown (a new one gets its id here).
// A question in the conversation shown (or in the one given: a chat window's, which the panel then shows too).
function chatAsk(question,given=null){
  const key=targetKey();let thread=given??chatThread(key,insightThreads(insightState.results.get(key)));
  if(!thread)thread=crypto.randomUUID();insightState.thread.set(key,thread);
  insightState.threadsOpen=false;return insightRun('ask',{question,thread});
}
// 메모로 보내기: a turn (or the part of its answer selected) or the whole conversation goes into a memo of this paper,
// with the AI head, the question and the statements with their pages. It is a new memo, unless the conversation already
// sent to one this session: then a small menu also offers to add after that memo.
function turnMarkdown(r,say,picked=''){
  const line=c=>`• ${c.text}${c.evidence.length?' ['+[...new Set(c.evidence.map(e=>'p.'+e.page))].join(', ')+']':''}${c.basis==='model'?' '+say('modelReading'):''}${c.source?` — ${c.source}`:''}${c.unsupported?' '+say('noEvidence'):''}`;
  const claims=r.sections?.answer||[];
  return [`**Q.** ${r.question}`,...(picked?[picked.split('\n').map(l=>'> '+l).join('\n')]:[...claims.map(line),...(r.followUps||[]).map(f=>f.text),r.insufficient&&!claims.length?say('noEvidence'):''])].filter(Boolean).join('\n');
}
// A result or a conversation as Markdown, for 내보내기 (as 메모로 보내기 writes a turn).
function insightMarkdown(r){
  const language=resultLanguage(r),say=(name,values)=>memoLabels().memoLabel(name,language,values),head=`[${say('resultHead',{kind:r.kind,model:r.model,date:memoLabels().memoDate(r.createdAt,language)})}]`;
  if(r.kind==='ask')return head+'\n'+turnMarkdown(r,say);
  const line=c=>`- ${c.text}${c.evidence.length?' ['+[...new Set(c.evidence.map(e=>'p.'+e.page))].join(', ')+']':''}${c.basis==='model'?' '+say('modelReading'):''}${c.source?` — ${c.source}`:''}${c.unsupported?' '+say('noEvidence'):''}`;
  return [head,r.selection&&String(r.selection).split('\n').map(l=>'> '+l).join('\n'),r.translation,...Object.entries(r.sections||{}).filter(([,list])=>list.length).map(([key,list])=>`### ${sectionLabel(key)||key}\n\n${list.map(line).join('\n')}`),...(r.followUps||[]).map(f=>f.text)].filter(Boolean).join('\n\n');
}
function chatExport(key,thread){
  const turns=insightThreads(insightState.results.get(key)).find(t=>t.id===thread)?.turns||[];if(!turns.length){toast(tr('내보낼 대화가 아직 없습니다.'));return null;}
  const last=turns.at(-1),language=resultLanguage(last),say=(name,values)=>memoLabels().memoLabel(name,language,values);
  return {title:chatTitle(turns),markdown:`[${say('resultHead',{kind:'ask',model:last.model,date:memoLabels().memoDate(last.createdAt,language)})}]\n\n`+turns.map(r=>turnMarkdown(r,say)).join('\n\n')};
}
async function chatToMemo(ids,{picked='',into=null}={}){
  const all=insightState.results.get(targetKey())||[],rs=ids.map(id=>all.find(r=>r.id===id)).filter(Boolean);if(!rs.length)return;
  const language=resultLanguage(rs.at(-1)),say=(name,values)=>memoLabels().memoLabel(name,language,values),last=rs.at(-1);
  const text=`[${say('resultHead',{kind:'ask',model:last.model,date:memoLabels().memoDate(last.createdAt,language)})}]\n`+rs.map(r=>turnMarkdown(r,say,picked)).join('\n\n');
  const p=selected();if(!p)return;let key=into&&memoKeysOf(p.id).includes(into)?into:null;
  if(key)setNote(key,(notes[key]?.trim()?notes[key]+'\n\n':'')+text);else key=newMemo(text,'Q. '+oneLine(rs[0].question,60));
  insightState.sentMemo.set(threadOf(rs[0]),key);await desktopNotes();
  // An editor the memo is open in (its window) shows it from the top, as after an AI result is added there.
  aiTakenTop([noteEditor,...noteWindows].filter(ed=>ed?.key===key),`.memo-card[data-memo="${CSS.escape(key)}"]`);
  toast(into&&key===into?tr('메모 ‘{title}’ 끝에 추가했습니다.',{title:noteLabel(key)}):tr('새 메모로 보냈습니다.'),6000);const t=document.querySelector('#toast');
  if(t)t.insertAdjacentHTML('beforeend',` <button type="button" class="toast-action" data-open-memo="${esc(key)}">${tr('메모 보기')}</button>`);
}
let chatMenu=null;
function closeChatMenu(){chatMenu?.remove();chatMenu=null;}
function chatMemoClick(button){
  const key=targetKey(),current=chatThread(key,insightThreads(insightState.results.get(key))),turn=button.dataset.chatMemo;
  const ids=turn?[turn]:(insightThreads(insightState.results.get(key)).find(t=>t.id===current)?.turns||[]).map(r=>r.id);if(!ids.length)return;
  const r=insightState.results.get(key)?.find(x=>x.id===ids[0]),picked=turn&&insightState.chatPick?.id===turn?insightState.chatPick.text:'';insightState.chatPick=null;
  const earlier=r&&insightState.sentMemo.get(threadOf(r)),p=selected(),open=earlier&&p&&memoKeysOf(p.id).includes(earlier)?earlier:null;
  if(!open){runDesktop(()=>chatToMemo(ids,{picked}))();return;}
  closeChatMenu();const menu=document.createElement('div');menu.className='note-ai-menu chat-memo-menu';menu.setAttribute('role','menu');
  menu.innerHTML=`${picked?`<div class="note-ai-menu-group" role="presentation">${tr('고른 부분')}</div>`:''}<button type="button" role="menuitem" data-chat-memo-to=""><span>${tr('새 메모로')}</span></button><button type="button" role="menuitem" data-chat-memo-to="${esc(open)}"><span>${tr('‘{title}’ 끝에 추가',{title:esc(noteLabel(open))})}</span></button>`;
  (button.closest('dialog')||document.body).append(menu);const box=button.getBoundingClientRect(),size=menu.getBoundingClientRect(); // over an open dialog (the large view), in it
  menu.style.left=Math.max(8,Math.min(box.right-size.width,innerWidth-size.width-8))+'px';menu.style.top=(box.top-size.height-6>=8?box.top-size.height-6:Math.min(box.bottom+6,innerHeight-size.height-8))+'px';
  chatMenu=menu;menu.chat={ids,picked,button,at:box};menu.querySelector('button').focus({preventScroll:true});
}
// The selection is read as the button is pressed (a click may move it).
document.addEventListener('pointerdown',event=>{
  const button=event.target.closest?.('[data-chat-memo]');if(!button||!button.dataset.chatMemo){return;}
  const sel=getSelection(),text=String(sel||'').trim(),turn=button.closest('.chat-turn');
  insightState.chatPick=text&&turn&&sel.anchorNode&&turn.querySelector('.chat-a')?.contains(sel.anchorNode)?{id:button.dataset.chatMemo,text}:null;
},true);
document.addEventListener('click',event=>{
  const to=event.target.closest?.('[data-chat-memo-to]');if(to&&chatMenu){const {ids,picked}=chatMenu.chat;closeChatMenu();runDesktop(()=>chatToMemo(ids,{picked,into:to.dataset.chatMemoTo||null}))();return;}
  if(chatMenu&&!chatMenu.contains(event.target))closeChatMenu();
  const memo=event.target.closest?.('[data-chat-memo]');if(memo){chatMemoClick(memo);return;}
  const threads=event.target.closest?.('[data-chat-threads]');if(threads){insightState.threadsOpen=!insightState.threadsOpen;refreshInsightPanel();return;}
  const pick=event.target.closest?.('[data-chat-thread]');if(pick){insightState.thread.set(targetKey(),pick.dataset.chatThread);insightState.threadsOpen=false;insightState.error='';insightState.chatToEnd=true;refreshInsightPanel();return;}
  if(event.target.closest?.('[data-chat-new]')){insightState.thread.set(targetKey(),'');insightState.threadsOpen=false;insightState.error='';refreshInsightPanel();document.querySelector('#insight-question')?.focus();}
});
document.addEventListener('keydown',event=>{if(chatMenu&&event.key==='Escape'){event.preventDefault();event.stopPropagation();closeChatMenu();}},true);
// A scroll closes the menu only when it moves the button it belongs to.
document.addEventListener('scroll',event=>{if(!chatMenu||chatMenu.contains(event.target))return;const box=chatMenu.chat.button.getBoundingClientRect(),at=chatMenu.chat.at;if(!chatMenu.chat.button.isConnected||Math.abs(box.top-at.top)>1||Math.abs(box.left-at.left)>1)closeChatMenu();},true);
document.addEventListener('input',event=>{if(event.target.id==='insight-question'||event.target.id==='insight-question-wide')insightState.draft.set(targetKey(),event.target.value);});
// An AI 선택 설명 belongs to the sentence it explains, so it is kept as an annotation (주석 tab), with the
// selection as its quote and the explanation (claims and their cited pages) as Markdown.
// Written in the language of the result itself (Korean before results recorded one), not the setting now: an older
// Korean result added after the AI language changed keeps a Korean head over its Korean text.
const resultLanguage=r=>r?.language||'ko';
function explainMarkdown(r){
  const say=(name,values)=>memoLabels().memoLabel(name,resultLanguage(r),values);
  const claims=(r.sections?.explanation||[]).map(c=>`- ${c.basis==='model'?say('modelReading')+' ':''}${c.text}${c.evidence?.length?' '+c.evidence.map(e=>`(p.${e.page})`).join(' '):''}${c.unsupported?say('noEvidenceSuffix'):''}`).join('\n');
  return [r.translation?`${say('translationBold')}${r.translation}`:'',claims].filter(Boolean).join('\n\n')||say('noExplanation');
}
async function explainToAnnotation(vault,paperId,attachmentId,r){
  const snapshot=await window.appApi.addAnnotation(vault,paperId,attachmentId,{page:Number(r.page)||1,quote:String(r.selection||'').slice(0,10000),body:explainMarkdown(r).slice(0,20000),sourceHash:r.sourceHash,kind:'explain',model:r.model,...(r.createdAt?{createdAt:r.createdAt}:{})});
  await window.appApi.aiRemove(vault,paperId,attachmentId,r.id).catch(()=>{});return snapshot;
}
// Earlier 선택 설명 results move to the 주석 tab when their file is unchanged; the others stay in the list.
async function moveExplainResults(list){
  const vault=state.storageKey,paperId=state.selected,attachmentId=state.selectedAttachment,keep=[];let snapshot=null,moved=0;
  for(const r of list){if(r.kind!=='explain'){keep.push(r);continue;}try{snapshot=await explainToAnnotation(vault,paperId,attachmentId,r);moved++;}catch{keep.push(r);}}
  if(snapshot&&state.storageKey===vault&&state.selected===paperId){applyAnnotations(snapshot);toast(tr('AI 선택 설명 {n}개를 주석 탭으로 옮겼습니다.',{n:moved}));}
  return keep;
}
// An AI records file that cannot be read (left by git with conflict marks neither side of which reads) is said in the AI
// records' place instead of a notice; the rest of the 요약 tab works as before.
async function loadInsights(){const key=targetKey();try{let list;try{list=await window.appApi.aiList(state.storageKey,state.selected,state.selectedAttachment);}catch(error){if(errorCode(error)!=='APP_AI_RECORDS_UNREADABLE')throw error;(insightState.unreadable||=new Map()).set(key,plainError(error));if(key===targetKey())refreshInsightPanel();return;}insightState.unreadable?.delete(key);if(key!==targetKey())return;if(list.some(r=>r.kind==='explain'))list=await moveExplainResults(list);if(key!==targetKey())return;insightState.results.set(key,list);refreshInsightPanel();}finally{setTimeout(()=>insightState.loading?.delete(key),key===targetKey()&&!insightState.results.has(key)?30000:0);}}
// Paragraph blocks with stable IDs and page coordinates, read once per version.
async function insightBlocks(){
  const key=targetKey(),cached=insightState.blocks.get(key);
  const engine=await pdfEngine(),{pdf,hash}=await engine.documentFor(state.storageKey,state.selected,false,state.selectedAttachment);
  insightState.hash={key,value:hash};
  if(cached?.hash===hash)return cached;
  const structured=await engine.structuredPages(pdf,hash,(done,total)=>{insightState.busy={key,message:tr('문서 구조를 읽는 중 {done}/{total}쪽',{done:Math.min(done+1,total),total})};refreshInsightPanel();});
  const blocks=structured.flatMap((page,i)=>page.blocks.map(b=>({id:b.id,page:i+1,text:b.text,section:b.sectionTitle||'',x:b.x,y:b.y,width:b.width,height:b.height,pageWidth:page.width,pageHeight:page.height})));
  const value={hash,blocks,pages:pdf.numPages};insightState.blocks.set(key,value);return value;
}
// The pages as images for an AI tab question (questionPageImage), made once per version of the paper and kept for the
// paper open: every page, as Claude reads a PDF given to it whole, for a paper of at most 100 pages and a model that
// takes images (one listed as text-only gets the text alone, as does a longer paper). They are made ahead, when the AI
// tab opens (insightPrefetch), one job per paper version: a question asked while it runs waits for it, showing where
// it is, instead of starting another. A job for a paper no longer open stops (only the open paper's pictures are kept).
function insightPageJob(key,engine,pdf,hash){
  const kept=insightState.pageImages;if(kept?.key===key&&kept.hash===hash)return Promise.resolve(kept.images);
  const running=insightState.pageJob;if(running?.key===key&&running.hash===hash)return running.promise;
  const job={key,hash,done:0,total:pdf.numPages,onPage:null};insightState.pageJob=job;
  job.promise=(async()=>{
    const images=[];
    for(let n=1;n<=pdf.numPages;n++){if(insightState.pageJob!==job)return null;if(key!==targetKey()){insightState.pageJob=null;return null;}images.push(await engine.questionPageImage(pdf,n));job.done=n;job.onPage?.();await new Promise(resolve=>setTimeout(resolve,15));} // a pause between pages keeps typing smooth
    if(insightState.pageJob===job){insightState.pageImages={key,hash,images};insightState.pageJob=null;}
    return images;
  })();
  job.promise.catch(()=>{if(insightState.pageJob===job)insightState.pageJob=null;});
  return job.promise;
}
async function insightPageImages(choice){
  const key=targetKey(),model=modelGroupsShown.find(g=>g.id===choice?.connection)?.models.find(m=>m.id===choice?.model);if(model?.vision===false)return [];
  const engine=await pdfEngine(),{pdf,hash}=await engine.documentFor(state.storageKey,state.selected,false,state.selectedAttachment);
  if(pdf.numPages>100||typeof engine.questionPageImage!=='function')return [];
  const pending=insightPageJob(key,engine,pdf,hash),job=insightState.pageJob?.key===key?insightState.pageJob:null;
  if(job){const show=()=>{insightState.busy={key,message:tr('쪽 그림을 만드는 중 {done}/{total}쪽',{done:Math.min(job.done+1,job.total),total:job.total})};refreshInsightPanel();};job.onPage=show;show();}
  try{const images=await pending;return images&&key===targetKey()?images:[];}finally{if(job)job.onPage=null;}
}
// When the AI tab opens for a paper, its text structure and page pictures are made in the background, so the first
// question does not wait for them (once per paper while it stays open; nothing shows unless a question waits).
async function insightPrefetch(){
  const key=targetKey();if(state.tab!=='AI'||!state.selected||insightState.prefetched===key)return;insightState.prefetched=key;
  const choice=insightChoice(modelGroupsShown),model=modelGroupsShown.find(g=>g.id===choice?.connection)?.models.find(m=>m.id===choice?.model);
  const engine=await pdfEngine(),{pdf,hash}=await engine.documentFor(state.storageKey,state.selected,false,state.selectedAttachment);if(key!==targetKey())return;
  if(pdf.numPages<=500)await engine.structuredPages(pdf,hash).catch(error=>globalThis.quietError?.('ai-prefetch-structure',error));
  if(key!==targetKey()||model?.vision===false||pdf.numPages>100||typeof engine.questionPageImage!=='function')return;
  await insightPageJob(key,engine,pdf,hash);
}
// While this paper's AI records cannot be read, nothing is sent: the answer could not be kept and the use would be spent.
const recordsUnreadable=()=>insightState.unreadable?.has(targetKey());
async function insightRun(kind,extra={}){
  if(['summary','explain','ask'].includes(kind)&&recordsUnreadable()){toast(tr('이 자료의 AI 기록 파일을 읽을 수 없어 AI 요청을 보내지 않습니다.'));return;}
  if(insightState.busy?.key===targetKey())return;
  // One AI request at a time (the main process runs one): a request still running for another paper keeps its
  // progress and its 취소, and this one is not sent.
  if(insightState.busy?.kind){toast(tr('다른 자료의 AI 요청이 진행 중입니다. 끝나거나 그 자료에서 취소한 뒤 보내세요.'));return;}
  const groups=await readyModelGroups({onRefresh:refreshInsightChip});if(!groups)return;
  const choice=insightChoice(groups);refreshInsightChip();if(!choice?.model)return;
  const key=targetKey();insightState.error='';
  let source,pages=[];try{source=await insightBlocks();if(kind==='ask')pages=await insightPageImages(choice).catch(error=>{globalThis.quietError?.('ask-page-images',error);return [];});}finally{if(!insightState.busy?.kind)insightState.busy=null;refreshInsightPanel();}
  if(key!==targetKey())return;
  await insightSend({key,kind,extra,source,pages},choice);
}
async function insightSend(pending,choice){
  const model=choice.model;rememberChoice(choice,'ai');insightState.model=choice;if(pending.kind==='summary')insightState.summaryForm=false;
  if(insightState.busy?.kind&&insightState.busy.key!==pending.key){toast(tr('다른 자료의 AI 요청이 진행 중입니다. 끝나거나 그 자료에서 취소한 뒤 보내세요.'));return;}
  insightState.busy={key:pending.key,kind:pending.kind,...(pending.kind==='ask'?{question:pending.extra.question,thread:pending.extra.thread,message:tr('답변을 쓰는 중…')}:{message:tr('{kind} 요청 중…',{kind:kindLabel(pending.kind)})})};insightState.error='';
  if(pending.kind==='ask'&&(insightState.draft.get(pending.key)||'').trim()===pending.extra.question)insightState.draft.delete(pending.key);
  insightState.chatToEnd=true;refreshInsightPanel();
  try{
    const vault=state.storageKey,paperId=state.selected,attachmentId=state.selectedAttachment;
    const result=await window.appApi.aiRun(vault,paperId,attachmentId,pending.kind,model,{sourceHash:pending.source.hash,blocks:pending.source.blocks,...pending.extra,...(pending.pages?.length?{pageImages:pending.pages}:{}),connection:choice.connection});
    if(result.kind==='explain'){const snapshot=await explainToAnnotation(vault,paperId,attachmentId,result);if(state.storageKey===vault&&state.selected===paperId){insightState.busy=null;applyAnnotations(snapshot,'주석');const added=itemAnnotations.filter(a=>a.kind==='explain'&&a.paperId===paperId).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0];if(added)globalThis.appShowAnnotation?.(added.id);toast(tr('AI 선택 설명을 주석 탭에 추가했습니다.'));}return;} // i18n:keep — tab value
    const list=insightState.results.get(pending.key)||[];list.unshift(result);insightState.results.set(pending.key,list);
    if(result.kind==='ask'){insightState.thread.set(pending.key,threadOf(result));insightState.chatToEnd=true;}else insightState.open=result.id;
    // An AI summary goes into the four summary parts as soon as it comes when they are all empty (and its paper is
    // still the one open). Parts with writing in them are left as they are: the summary waits in the AI history, where
    // 요약 칸에 넣기 puts it in.
    if(result.kind==='summary')insightState.summaryRequest.delete(pending.key);
    if(result.kind==='summary'&&targetKey()===pending.key){insightState.busy=null;
      if([0,1,2,3].every(i=>!notes[`${state.selected}-summary-${i}`]?.trim()))await adoptInsight(result.id,'cards');
      else toast(tr('요약 칸에 이미 글이 있어 그대로 두었습니다. 새 요약은 아래 AI 기록의 ‘요약 칸에 넣기’로 넣을 수 있습니다.'),6000);}
  }catch(error){
    // Cancelled: nothing to tell (the question goes back to its box). Anything else is told in words.
    if(errorCode(error)!=='APP_AI_CANCELLED')insightState.error=plainError(error);
    if(pending.kind==='ask'&&!(insightState.draft.get(pending.key)||'').trim())insightState.draft.set(pending.key,pending.extra.question);}
  finally{insightState.busy=null;refreshInsightPanel();}
}
// What the AI tab shows while an answer is written: how much has come, and the statements so far (ai-progress).
function liveStatus(busy){return busy.progress?.chars?tr('답변을 받는 중… {n}자',{n:busy.progress.chars.toLocaleString(appI18n.uiLocale())}):busy.message;}
window.appApi.onAiProgress?.(progress=>{
  const busy=insightState.busy;if(progress?.source!=='insight'||!busy||busy.kind!=='ask')return;busy.progress=progress;
  // The panel's conversation and the large view's, when it is open.
  const roots=[document,...[...chatWindows].filter(v=>!v.child.closed).map(v=>v.root)];
  for(const turn of roots.flatMap(root=>[...root.querySelectorAll(`:is(.insight-chat,.insight-chat-wide)[data-insight-key="${CSS.escape(busy.key)}"] .chat-turn.pending`)])){
    const status=turn.querySelector('.chat-progress'),live=turn.querySelector('.chat-live'),wide=turn.closest('.chat-wide-thread'),wideEnd=wide&&wide.scrollHeight-wide.scrollTop-wide.clientHeight<48;if(status)status.textContent=liveStatus(busy);
    if(live){const end=live.scrollHeight-live.scrollTop-live.clientHeight<24;live.textContent=progress.preview||'';if(end)live.scrollTop=live.scrollHeight;}
    if(wideEnd)wide.scrollTop=wide.scrollHeight;}
});
// Evidence opens the original at the cited paragraph and outlines it briefly.
function showEvidence(resultId,blockId){
  const r=insightState.results.get(targetKey())?.find(x=>x.id===resultId),e=r&&Object.values(r.sections).flat().flatMap(c=>c.evidence).find(x=>x.blockId===blockId);if(!e)return;
  const container=document.querySelector('.original-pages'),viewer=container?.pdfViewer;if(!viewer){toast(tr('원문 화면에서 근거를 확인하세요.'));return;}
  if(insightState.hash?.value&&r.sourceHash!==insightState.hash.value)toast(tr('원문이 바뀌어 위치가 다를 수 있습니다.'));
  viewer.currentPageNumber=e.page;
  if(!e.rect)return;
  // PDF.js clears a page's extra layers when it renders it, so mark after that.
  const place=()=>{
    const view=viewer.getPageView(e.page-1);if(!view)return;view.div.querySelector('.ai-evidence')?.remove();
    const scale=view.viewport.width/e.rect.pageWidth,mark=document.createElement('div');mark.className='ai-evidence';mark.style.cssText=`left:${e.rect.x*scale}px;top:${e.rect.y*scale}px;width:${e.rect.width*scale}px;height:${e.rect.height*scale}px`;view.div.append(mark);
    container.scrollTop+=mark.getBoundingClientRect().top-container.getBoundingClientRect().top-60;setTimeout(()=>mark.remove(),4000);
  };
  const view=viewer.getPageView(e.page-1);
  if(view?.renderingState===3)place();
  else{const once=event=>{if(event.detail.index!==e.page-1)return;container.removeEventListener('app-pagerendered',once);place();};container.addEventListener('app-pagerendered',once);setTimeout(()=>container.removeEventListener('app-pagerendered',once),5000);}
}
// Keeping a result. Every result can be saved as a memo of its own (메모로 저장: the whole result, its kind as its
// title), so a result always lands in the same place. An AI summary fills the AI tab's four summary parts as it comes
// (insightSend), and again with 요약 칸에 넣기: each part after what is there, 기여 after 결과. Nothing is replaced;
// page markers are kept.
async function adoptInsight(id,into='memo'){
  const r=insightState.results.get(targetKey())?.find(x=>x.id===id);if(!r)return;if(into==='cards'&&r.kind!=='summary')into='memo';
  const language=resultLanguage(r),say=(name,values)=>memoLabels().memoLabel(name,language,values);
  const line=c=>`• ${c.text}${c.evidence.length?' ['+[...new Set(c.evidence.map(e=>'p.'+e.page))].join(', ')+']':''}${c.basis==='model'?' '+say('modelReading'):''}${c.source?` — ${c.source}`:''}${c.unsupported?' '+say('noEvidence'):''}`;
  const empty=!Object.values(r.sections||{}).flat().length;
  const tag=`[${say('resultHead',{kind:r.kind,model:r.model,date:memoLabels().memoDate(r.createdAt,language)})}]`;const added=[];let memoKey=null;
  const append=(noteKey,text)=>{if(!text)return;setNote(noteKey,(notes[noteKey]?notes[noteKey]+'\n\n':'')+text);added.push(text);};
  if(into==='cards'){
    ['question','method','result','limitation'].forEach((k,i)=>append(`${state.selected}-summary-${i}`,r.sections[k]?.length?tag+'\n'+r.sections[k].map(line).join('\n'):''));
    append(`${state.selected}-summary-2`,r.sections.contribution?.length?tag+say('contribution')+'\n'+r.sections.contribution.map(line).join('\n'):'');
  }else if(r.kind==='explain'){const text=[`[${say('explainHead',{file:noteHeadName(activeAttachment()?.name),page:r.page||1,model:r.model})}]`,r.selection&&'> '+r.selection.replace(/\n/g,'\n> '),r.translation&&say('translationLine')+r.translation,...Object.values(r.sections).flat().map(line),r.insufficient&&empty&&say('noEvidence')].filter(Boolean).join('\n');memoKey=newMemo(text,say('explainTitle',{page:r.page||1}));added.push(text);}
  else{
    // A summary keeps its parts under their names; an answer keeps its question.
    const parts=r.kind==='summary'?Object.entries(r.sections||{}).filter(([,list])=>list.length).map(([key,list])=>`**${sectionLabel(key)||key}**\n${list.map(line).join('\n')}`):Object.values(r.sections||{}).flat().map(line);
    const text=[tag,r.question&&'Q. '+r.question,r.selection&&'> '+r.selection,r.translation&&say('translationLine')+r.translation,...parts,r.insufficient&&empty&&say('noEvidence')].filter(Boolean).join(r.kind==='summary'?'\n\n':'\n');
    const asked=String(r.question||'').replace(/\s+/g,' '),title=r.kind==='ask'&&asked?'Q. '+(asked.length>60?asked.slice(0,59)+'…':asked):kindLabel(r.kind);
    memoKey=newMemo(text,title);added.push(text);
  }
  if(!added.length){toast(tr('넣을 내용이 없습니다.'));return;}
  // The parts show what was put in; only a memo is counted as kept from the result (메모로 저장 (n)).
  if(into==='cards'){await desktopNotes();refreshSummary();refreshInsightPanel();toast(tr('요약 칸(연구 질문 · 방법 · 결과 · 한계)에 넣었습니다.'));return;}
  await desktopNotes();const updated=await window.appApi.aiAdopt(state.storageKey,state.selected,state.selectedAttachment,id,added.join('\n\n'));
  const list=insightState.results.get(targetKey());list[list.findIndex(x=>x.id===id)]=updated;refreshInsightPanel();
  // Where it went, and a way there.
  toast(tr('새 메모로 저장했습니다.'),6000);const t=document.querySelector('#toast');
  if(t&&memoKey){t.insertAdjacentHTML('beforeend',` <button type="button" class="toast-action" data-open-memo="${esc(memoKey)}">${tr('메모 보기')}</button>`);}
}
// 메모 보기: the memo tab opens with that memo's card shown from its head (the panel was scrolled for the AI tab's
// conversation, and kept that place: the middle of the memo, or another memo).
document.addEventListener('click',event=>{const b=event.target.closest?.('#toast [data-open-memo]');if(!b)return;document.querySelector('#toast')?.classList.remove('show');openMemo(b.dataset.openMemo);});
Object.assign(actions,{
  'ai-summary':runDesktop(()=>{const request=(insightState.summaryRequest.get(targetKey())||'').trim();return insightRun('summary',request?{request}:{});}),
  'ai-summary-open':()=>{insightState.summaryForm=!insightState.summaryForm;refreshInsightPanel();if(insightState.summaryForm)document.querySelector('#insight-summary-request')?.focus();},
  'ai-cancel':runDesktop(()=>window.appApi.aiCancel())
});
// ⤢ 넓게 쓰기 / 크게 보기: the conversation in a large dialog (resizable, its size remembered), with the question box
// under it, as a memo opens in its wide editor. What is written there is the panel's box too, so closing keeps the draft;
// Enter (or 보내기) sends it as the box does and the dialog stays: the answer comes in it (refreshChatWide), and the
// conversation goes on there. A turn's ⤢ opens it at that turn. While an answer is written the box waits.
let chatWideToEnd=false;
async function insightQuestionWide(turnId=null){
  const box=document.querySelector('#insight-question');if(!box)return;const key=targetKey();
  const groups=await readyModelGroups({onRefresh:()=>refreshModelChoice('ask-model-wide')});if(!groups||!box.isConnected||key!==targetKey())return;
  closeStaleEditors();const busy=insightState.busy?.key===key;
  modal(tr('논문에 질문하기'),`<div class="insight-question-wide insight-chat-wide" data-insight-key="${esc(key)}"><div class="chat-thread chat-wide-thread">${chatThreadInner(key)}</div><div class="note-ai-composer"><textarea id="insight-question-wide" rows="2" placeholder="${tr('논문 전체에 질문하기 · 쪽 번호나 원문 문장을 넣어도 됩니다')}" aria-label="${tr('이 자료에 질문')}" ${busy?'disabled':''}>${esc(box.value)}</textarea><div class="note-ai-composer-bar"><span></span><button type="button" class="composer-icon composer-send" data-insight-wide-send title="${tr('보내기 (Enter · 줄바꿈은 Shift+Enter)')}" aria-label="${tr('질문 보내기')}" ${busy?'disabled':''}>${icon('composerSend')}</button></div></div><div class="insight-under">${modelField('ask-model-wide',groups,insightChoice(groups))}</div><p class="small muted">${tr('Enter로 보내고 Shift+Enter로 줄을 바꿉니다. 쪽 번호(예: 3쪽, p. 5)를 적거나 원문 문장을 붙여 넣으면 그 쪽의 본문을 먼저 봅니다')}</p></div>`,btn(tr('닫기'),'close','primary'));
  sizedDialog(['insight-question-dialog'],'app-chat-wide-size');showModelNotice('ask-model-wide');
  // 새 창에서 보기 in the title row, left of ×: where the window's own controls are, with no row of its own.
  dialogHeadTool('data-chat-window',tr('새 창에서 보기'),tr('이 대화 새 창에서 보기'));dialogExportTool(()=>chatExport(key,chatThread(key,insightThreads(insightState.results.get(key)))));
  const thread=dialog.querySelector('.chat-wide-thread'),turn=turnId&&thread.querySelector(`.chat-turn[data-insight="${CSS.escape(turnId)}"]`);
  if(turn){thread.scrollTop=turn.offsetTop-thread.offsetTop-8;turn.classList.add('chat-turn-shown');setTimeout(()=>turn.classList.remove('chat-turn-shown'),1600);}else thread.scrollTop=thread.scrollHeight;
  const area=dialog.querySelector('#insight-question-wide');growWide(area);if(!turn&&!area.disabled){area.focus();area.setSelectionRange(area.value.length,area.value.length);}
}
// The wide box is as tall as its lines up to a third of the dialog (the stylesheet caps it and scrolls beyond).
function growWide(area){if(!area)return;if(area.closest('.insight-chat-wide')){fitQuestion(area,true);return;}area.style.height='auto';area.style.height=area.scrollHeight+'px';}
// The large view follows the panel: its conversation is drawn again with the panel's (refreshInsightPanel), kept at its
// end when it was there (or a question was just sent from it), and its box waits while an answer is written.
function refreshChatWide(){
  const view=dialog.open&&dialog.querySelector('.insight-chat-wide');if(!view||view.dataset.insightKey!==targetKey())return;
  const key=view.dataset.insightKey,thread=view.querySelector('.chat-wide-thread'),top=thread.scrollTop,atEnd=chatWideToEnd||thread.scrollHeight-thread.scrollTop-thread.clientHeight<48;
  thread.innerHTML=chatThreadInner(key);thread.scrollTop=atEnd?thread.scrollHeight:top;chatWideToEnd=false;
  const busy=insightState.busy?.key===key,area=view.querySelector('#insight-question-wide'),send=view.querySelector('[data-insight-wide-send]'),was=area?.disabled;
  if(area)area.disabled=busy;if(send)send.disabled=busy;
  if(area&&was&&!busy&&(!document.activeElement||document.activeElement===document.body||document.activeElement===dialog))area.focus();
}
// The dialog goes back to its usual size when it closes (a later dialog opened before this close event arrives keeps its own).
// Closed, its conversation is taken away (a closed dialog keeps its content, and the turns would be there twice).
const leaveQuestionWide=()=>{if(dialog.open&&dialog.querySelector('#insight-question-wide'))return;if(!dialog.open)dialog.querySelector('.insight-chat-wide')?.remove();if(!dialog.classList.contains('insight-question-dialog'))return;dialog.classList.remove('insight-question-dialog');dialog.style.width='';dialog.style.height='';};
dialog.addEventListener('close',leaveQuestionWide);
// Sent from the large view: with its chip's choice, as from the panel; the view stays for the answer.
function insightAskWide(){
  const area=dialog.querySelector('#insight-question-wide');if(!area||area.disabled)return;const question=area.value.trim();if(!question){toast(tr('질문을 입력하세요.'));area.focus();return;}
  const choice=chosenModel('ask-model-wide');if(choice)insightState.model=choice;
  area.value='';growWide(area);chatWideToEnd=true;
  runDesktop(()=>chatAsk(question))();
}
// The question box is as tall as its lines (the stylesheet caps it and scrolls beyond).
function growQuestion(box){fitQuestion(box,true);}
document.addEventListener('input',event=>{
  if(event.target.id==='insight-question')growQuestion(event.target);
  if(event.target.id==='insight-question-wide'){growWide(event.target);const box=document.querySelector('#insight-question');if(box){box.value=event.target.value;growQuestion(box);}}
});
document.addEventListener('keydown',event=>{
  if(event.target.id==='insight-question'&&aiSendKey(event)){event.preventDefault();event.target.form?.requestSubmit();}
  if(event.target.id==='insight-question-wide'&&aiSendKey(event)){event.preventDefault();insightAskWide();}
});
document.addEventListener('click',event=>{if(event.target.closest?.('[data-insight-ask-wide]'))runDesktop(()=>insightQuestionWide())();const turn=event.target.closest?.('[data-chat-wide]');if(turn)runDesktop(()=>insightQuestionWide(turn.dataset.chatWide))();if(event.target.closest?.('[data-insight-wide-send]'))insightAskWide();if(event.target.closest?.('[data-chat-window]'))openChatWindow();});
document.addEventListener('submit',event=>{if(!event.target.matches('[data-insight-ask]'))return;event.preventDefault();const question=document.querySelector('#insight-question').value.trim();if(question)runDesktop(()=>chatAsk(question))();});
// ⓘ: the note shows on hover or focus; a click keeps it open until the next click elsewhere.
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.classList.remove('insight-wide-dialog');}); // a late close (queued) leaves a dialog open again as it is
// A result read large (the dialog) or in a window of its own: the AI panel asks about it like a memo's
// 질문하기 (the result and its earlier follow-ups go along as context), and an answer taken is kept
// under the result. Each view knows the vault, paper and file it was opened for.
const insightWhere=()=>({vault:state.storageKey,paperId:state.selected,attachmentId:state.selectedAttachment,key:targetKey()});
const insightFind=(where,id)=>insightState.results.get(where.key)?.find(x=>x.id===id)||null;
const insightHere=where=>where.vault===state.storageKey&&where.key===targetKey();
// The result as text for the model: its question or passage, its claims, and what was asked after.
function insightText(r){return [r.question&&'Q. '+r.question,r.selection&&'선택: '+r.selection,r.translation&&'번역: '+r.translation,...Object.entries(r.sections||{}).flatMap(([k,list])=>list.map(c=>`${insightSections[k]||k}: ${c.text}`)),...(r.followUps||[]).map(f=>f.text)].filter(Boolean).join('\n');} // i18n:keep — the text sent to the AI as this result (labels unchanged)
const insightWideInner=r=>`<p class="small muted">${esc(new Date(r.createdAt).toLocaleString(appI18n.uiLocale()))}</p>${insightBody(r)}`;
function insightViewHtml(r,inWindow=false){return `<div class="insight-view"><div class="md-toolbar insight-view-tools" role="toolbar" aria-label="${tr('AI 결과')}"><button type="button" class="md-tool md-ai ai-pill" data-editor-ai title="${tr('AI에게 이어서 묻기')}" aria-label="${tr('AI에게 이어서 묻기')}" aria-expanded="false">${icon('memoAi')}<span class=\"ai-label\">${tr('AI에게 묻기')}</span></button></div><div class="note-ai" hidden></div><div class="insight-wide" data-insight="${esc(r.id)}">${insightWideInner(r)}</div></div>`;}
let insightView=null;const insightWindows=new Set();
function insightMountAi(root,where,r,win){
  const ed={key:null,root,doc:root.ownerDocument,win,ai:null,inWindow:win!==window};
  ed.aiTarget={what:tr('이 결과'),text:()=>insightText(insightFind(where,r.id)||r),paperId:where.paperId,section:insightTitle(r),context:'ai-result',edit:false,addLabel:tr('결과에 추가'),take:text=>insightFollowUp(where,r.id,text,editorAiChoice(ed)?.model)};
  bindEditorAi(ed,{click:true});root.addEventListener('click',event=>{if(event.target.closest('[data-editor-ai]'))editorAiToggle(ed,null);});
  return ed;
}
function insightWide(id,{ai=false}={}){
  const where=insightWhere(),r=insightFind(where,id);if(!r)return;
  modal(esc(insightTitle(r)),insightViewHtml(r),btn(tr('닫기'),'close','primary'));dialogHeadTool(`data-insight-window="${esc(r.id)}"`,tr('새 창에서 보기'),tr('새 창에서 보기'));dialogExportTool(()=>{const now=insightFind(insightWhere(),r.id)||r;return {title:insightTitle(now),markdown:insightMarkdown(now)};});if(typeof dialogTitleField==='function'){dialogTitleField(`<input class="memo-title" data-insight-title="${esc(r.id)}" value="${esc(ownTitle(r))}" maxlength="200" aria-label="${tr('AI 결과 제목')}">`);dialog.querySelector('.dialog-title-edit input').placeholder=insightDefaultTitle(r);}dialog.classList.add('insight-wide-dialog');
  const root=dialog.querySelector('.insight-view'),ed=insightMountAi(root,where,r,window);insightView={ed,where,id,root};
  if(ai)editorAiToggle(ed,null);
}
dialog.addEventListener('close',()=>{if(insightView&&!(dialog.open&&insightView.root.isConnected)){editorAiClose(insightView.ed);insightView=null;}}); // a late close of an earlier opening leaves this view
function openInsightWindow(id){
  const where=insightWhere(),r=insightFind(where,id);if(!r)return;if(dialog.open&&insightView?.id===id)dialog.close();
  openViewWindow(viewWindowName('insight',where.vault,where.key,id),`AI · ${insightTitle(r)}`,(child,main,header)=>{
    main.classList.add('note-window','insight-window');main.innerHTML=insightViewHtml(r,true);windowExportTool(child,main,header,()=>{const now=insightFind(where,id)||r;return {title:insightTitle(now),markdown:insightMarkdown(now)};});
    const root=main.querySelector('.insight-view'),ed=insightMountAi(root,where,r,child),view={ed,where,id,root};insightWindows.add(view);
    // Its evidence, 메모로 저장 and 요약 칸에 넣기 act in the app (the app's own handlers do not hear this window).
    root.addEventListener('click',event=>{
      const evidence=event.target.closest('[data-evidence]'),adopt=event.target.closest('[data-ai-adopt],[data-ai-fill]');if(!evidence&&!adopt)return;
      if(!insightHere(where)){toast(tr('이 결과의 자료를 다시 열어야 합니다.'));return;}
      if(evidence){const [rid,block]=evidence.dataset.evidence.split('|');window.focus();showEvidence(rid,block);}else runDesktop(()=>adoptInsight(adopt.dataset.aiAdopt||adopt.dataset.aiFill,adopt.dataset.aiFill?'cards':'memo'))();
    });
    child.addEventListener('pagehide',()=>{editorAiClose(ed);insightWindows.delete(view);});
  });
}
// A result (or a conversation's turn) deleted, from the app or from a chat window.
function removeAiResult(id){runDesktop(async()=>{await window.appApi.aiRemove(state.storageKey,state.selected,state.selectedAttachment,id);const list=insightState.results.get(targetKey())||[];insightState.results.set(targetKey(),list.filter(r=>r.id!==id));refreshInsightPanel();})();}
// 새 창에서 보기 (the large view's title row, left of ×): the conversation in a window of its own (renderer.js openViewWindow), for a
// second screen. It keeps to its conversation whatever the panel shows; it is drawn again with the panel
// (refreshChatWindows) and follows an answer being written. Its question goes on with its conversation, with the model
// chosen in the AI tab. The window has no app of its own: its buttons are heard here, and act on the paper open in the
// app (another paper open there, they say so in the window).
const chatWindows=new Set();
function chatWindowInner(view){
  const key=view.where.key,busy=Boolean(insightState.busy);
  return `<div class="insight-question-wide insight-chat-wide chat-window-view" data-insight-key="${esc(key)}"><div class="chat-thread chat-wide-thread">${chatThreadInner(key,chatState(key,view.thread))}</div><p class="chat-window-note small" role="status" hidden></p><div class="note-ai-composer"><textarea class="chat-window-question" rows="2" placeholder="${tr('이어서 묻기 · 앞의 대화를 이어받습니다')}" aria-label="${tr('이 자료에 질문')}" ${busy?'disabled':''}></textarea><div class="note-ai-composer-bar"><span class="small muted">${tr('앱의 AI 탭에서 고른 모델로 보냅니다')}</span><button type="button" class="composer-icon composer-send" data-chat-window-send title="${tr('보내기 (Enter · 줄바꿈은 Shift+Enter)')}" aria-label="${tr('질문 보내기')}" ${busy?'disabled':''}>${icon('composerSend')}</button></div></div></div>`;
}
// A word for the window (the app's own notices show in the app's window).
function chatWindowNote(view,text){const note=view.root.querySelector('.chat-window-note');if(!note)return;note.textContent=text;note.hidden=false;clearTimeout(view.noteTimer);view.noteTimer=setTimeout(()=>{note.hidden=true;},4000);}
function openChatWindow(){
  const where=insightWhere(),key=where.key,threads=insightThreads(insightState.results.get(key)),thread=chatThread(key,threads),turns=threads.find(t=>t.id===thread)?.turns||[];
  if(dialog.open&&dialog.querySelector('.insight-chat-wide'))dialog.close();
  openViewWindow(viewWindowName('chat',where.vault,key,thread||'new'),`AI · ${chatTitle(turns)}`,(child,main,header)=>{
    main.classList.add('note-window','chat-window');windowExportTool(child,main,header,()=>chatExport(where.key,view.thread));
    const view={child,where,thread,root:main,toEnd:true,picked:''};main.innerHTML=chatWindowInner(view);chatWindows.add(view);
    const end=()=>{const t=main.querySelector('.chat-wide-thread');if(t)t.scrollTop=t.scrollHeight;};end();
    // The words picked in an answer are read as 메모로 is pressed (the click may move the selection).
    main.addEventListener('pointerdown',event=>{const memo=event.target.closest('[data-chat-memo]');if(!memo)return;const sel=child.getSelection(),text=String(sel||'').trim(),turn=memo.closest('.chat-turn');view.picked=text&&turn&&sel.anchorNode&&turn.querySelector('.chat-a')?.contains(sel.anchorNode)?text:'';},true);
    main.addEventListener('click',event=>{
      const t=event.target;if(t.closest('[data-chat-window-send]')){chatWindowAsk(view);return;}
      if(t.closest('[data-action="ai-cancel"]')){actions['ai-cancel']();return;}
      const evidence=t.closest('[data-evidence]'),memo=t.closest('[data-chat-memo]'),remove=t.closest('[data-ai-remove]');if(!evidence&&!memo&&!remove)return;
      if(!insightHere(view.where)){chatWindowNote(view,tr('이 대화의 자료를 앱에서 다시 열어야 합니다.'));return;}
      if(evidence){const [rid,block]=evidence.dataset.evidence.split('|');window.focus();showEvidence(rid,block);}
      else if(memo){const picked=view.picked;view.picked='';runDesktop(async()=>{await chatToMemo([memo.dataset.chatMemo],{picked});chatWindowNote(view,tr('새 메모로 보냈습니다.'));})();}
      else removeAiResult(remove.dataset.aiRemove);
    });
    main.addEventListener('keydown',event=>{if(event.target.matches?.('.chat-window-question')&&aiSendKey(event)){event.preventDefault();chatWindowAsk(view);}});
    child.addEventListener('pagehide',()=>chatWindows.delete(view));
    fitQuestion(main.querySelector('.chat-window-question'));main.querySelector('.chat-window-question')?.focus();
  });
}
// Asked in a chat window: on with its conversation (a new one gets its id here), the panel showing it too.
function chatWindowAsk(view){
  const area=view.root.querySelector('.chat-window-question');if(!area||area.disabled)return;const question=area.value.trim();if(!question){area.focus();return;}
  if(!insightHere(view.where)){chatWindowNote(view,tr('이 대화의 자료를 앱에서 다시 열어야 합니다.'));return;}
  if(insightState.busy){chatWindowNote(view,tr('다른 AI 요청이 끝난 뒤 보내세요.'));return;}
  view.thread||=crypto.randomUUID();view.toEnd=true;area.value='';
  runDesktop(()=>chatAsk(question,view.thread))();
}
// The windows drawn again with the panel: each its own conversation, kept at its end when it was there (or a question
// was just sent from it); a window whose paper's records are not at hand (another vault opened) keeps what it shows.
function refreshChatWindows(){
  for(const view of [...chatWindows]){
    if(view.child.closed){chatWindows.delete(view);continue;}
    const key=view.where.key;if(!insightState.results.has(key))continue;
    const thread=view.root.querySelector('.chat-wide-thread');if(!thread)continue;
    const atEnd=view.toEnd||thread.scrollHeight-thread.scrollTop-thread.clientHeight<48,top=thread.scrollTop;
    const s=chatState(key,view.thread);thread.innerHTML=chatThreadInner(key,s);thread.scrollTop=atEnd?thread.scrollHeight:top;view.toEnd=false;
    // A window opened on a new conversation takes its first question as its title once there is one.
    const title=`AI · ${chatTitle(s.turns)}`,doc=view.child.document;
    if(doc.title!==title){doc.title=title;const head=doc.querySelector('.view-window>header strong');if(head)head.textContent=title;}
    const busy=Boolean(insightState.busy),area=view.root.querySelector('.chat-window-question'),send=view.root.querySelector('[data-chat-window-send]'),was=area?.disabled;
    if(area)area.disabled=busy;if(send)send.disabled=busy;if(area&&was&&!busy&&view.child.document.hasFocus())area.focus();
  }
}
// A name typed over a conversation's or a result's title: saved when the field is left (or Enter), shown wherever it is named.
async function insightRename(field){
  const chat=field.dataset.chatTitle!==undefined,id=chat?field.dataset.chatTitle:field.dataset.insightTitle,where=insightWhere(),list=insightState.results.get(where.key),i=list?list.findIndex(x=>x.id===id):-1;if(i<0)return;
  let name=field.value.replace(/\s+/g,' ').trim();if(!ownTitle(list[i])&&name===field.placeholder.replace(/\s+/g,' ').trim())name=''; // the name it already goes by, put in the field to be edited (below) and left as it was
  if(name===ownTitle(list[i]))return;
  list[i]=await window.appApi.aiRename(where.vault,where.paperId,where.attachmentId,id,name);
  if(where.key!==targetKey())return;
  // The field keeps the cursor when it is still being typed in; the lists and windows that name it are drawn again.
  if(document.activeElement===field)field.value=ownTitle(list[i]);else refreshInsightPanel();
  refreshChatWide();refreshChatWindows();
}
document.addEventListener('change',event=>{const field=event.target.closest?.('[data-chat-title],[data-insight-title]');if(field)runDesktop(()=>insightRename(field))();});
// A conversation or result that has no title of its own is named by its question (the field's placeholder): pressed,
// the field takes that name, selected, so it is changed rather than typed anew; left unchanged, it is empty again.
document.addEventListener('focusin',event=>{const field=event.target.closest?.('[data-chat-title],[data-insight-title]');if(field&&!field.value&&field.placeholder){field.value=field.placeholder;field.select();}});
document.addEventListener('focusout',event=>{const field=event.target.closest?.('[data-chat-title],[data-insight-title]');if(field&&field.value.trim()===field.placeholder.trim()){const id=field.dataset.chatTitle??field.dataset.insightTitle,r=insightState.results.get(targetKey())?.find(x=>x.id===id);if(r&&!ownTitle(r))field.value='';}});
document.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&event.target.matches?.('[data-chat-title],[data-insight-title]')){event.preventDefault();event.target.blur();}});
// A follow-up taken from the AI panel: saved under the result, shown in the tab and in every open view of it.
async function insightFollowUp(where,id,text,model){
  if(where.vault!==state.storageKey){toast(tr('저장소가 바뀌어 이 결과에 추가할 수 없습니다.'));return false;}
  const updated=await window.appApi.aiFollowUp(where.vault,where.paperId,where.attachmentId,id,{text,model:model||''});
  const list=insightState.results.get(where.key),i=list?list.findIndex(x=>x.id===id):-1;if(i>=0)list[i]=updated;
  refreshInsightPanel();for(const v of [insightView,...insightWindows])if(v&&v.id===id&&v.where.key===where.key){const body=v.root.querySelector('.insight-wide');if(body)body.innerHTML=insightWideInner(updated);}
  toast(tr('결과 아래에 추가했습니다.'));return true;
}

document.addEventListener('click',event=>{
  const info=event.target.closest('[data-insight-info]');
  document.querySelectorAll('.insight-info.open').forEach(node=>{if(!info||!node.contains(info)){node.classList.remove('open');node.querySelector('[data-insight-info]')?.setAttribute('aria-expanded','false');}});
  if(info){const box=info.closest('.insight-info'),on=!box.classList.contains('open');box.classList.toggle('open',on);info.setAttribute('aria-expanded',String(on));return;}
  const wide=event.target.closest('[data-insight-wide]');if(wide){event.stopPropagation();insightWide(wide.dataset.insightWide);return;}
  const ai=event.target.closest('[data-insight-ai]');if(ai){event.stopPropagation();insightWide(ai.dataset.insightAi,{ai:true});return;}
  const win=event.target.closest('[data-insight-window]');if(win){event.stopPropagation();openInsightWindow(win.dataset.insightWindow);return;}
  const card=event.target.closest('.insight-results-panel .insight-card');
  if(card){
    if(event.target.closest('[data-insight-fold]')||card.classList.contains('open')&&(event.target===card||event.target.classList.contains('memo-card-head'))){insightState.open=null;refreshInsightPanel();return;}
    if(!card.classList.contains('open')&&!event.target.closest('button,a,input')){insightState.open=card.dataset.insight;refreshInsightPanel();document.querySelector('.insight-card.open')?.focus?.();return;}
  }
  const evidence=event.target.closest('[data-evidence]');if(evidence){if(evidence.closest('dialog'))dialog.close();const [id,block]=evidence.dataset.evidence.split('|');showEvidence(id,block);}
  const adopt=event.target.closest('[data-ai-adopt],[data-ai-fill]');if(adopt)runDesktop(()=>adoptInsight(adopt.dataset.aiAdopt||adopt.dataset.aiFill,adopt.dataset.aiFill?'cards':'memo'))();
  const remove=event.target.closest('[data-ai-remove]');if(remove)removeAiResult(remove.dataset.aiRemove);
});

document.addEventListener('keydown',event=>{
  const card=event.target.closest?.('.insight-results-panel .insight-card');if(!card)return;
  if(!card.classList.contains('open')&&event.target===card&&(event.key==='Enter'||event.key===' ')){event.preventDefault();card.click();}
  else if(card.classList.contains('open')&&event.key==='Escape'&&!dialog.open){event.preventDefault();insightState.open=null;refreshInsightPanel();}
});
// The open result's corner: drag to change the height (kept while the app runs).
document.addEventListener('pointerdown',event=>{
  const grip=event.target.closest('[data-insight-grip]');if(!grip||event.button!==0)return;event.preventDefault();
  const body=grip.closest('.insight-box').querySelector('.insight-body'),startY=event.clientY,startH=body.offsetHeight;grip.setPointerCapture(event.pointerId);
  const move=e=>{const h=Math.max(80,Math.round(startH+e.clientY-startY));body.style.height=h+'px';body.style.maxHeight='none';insightState.heights.set(grip.dataset.insightGrip,h);};
  const up=()=>{grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',up);grip.removeEventListener('pointercancel',up);};
  grip.addEventListener('pointermove',move);grip.addEventListener('pointerup',up);grip.addEventListener('pointercancel',up);
});

// ---- Several papers side by side (selected in the library) ----
const baseBatchBar=batchBar;
batchBar=function(){return baseBatchBar().replace('<!--batch-ai-->',`<span class="batch-group" role="group" aria-label="AI"><button class="secondary small" data-action="ai-compare">${tr('AI 비교')}</button></span><!--batch-ai-->`);};
let comparePending=null,lastComparison=null;
async function blocksFor(paperId){
  const paper=papers.find(p=>p.id===paperId),attachment=paper?.attachments.find(a=>a.id===paper.primaryAttachmentId&&a.file)||paper?.attachments.find(a=>a.file&&a.role!=='translated');
  if(!attachment)return null;
  const engine=await pdfEngine(),{pdf,hash}=await engine.documentFor(state.storageKey,paperId,false,attachment.id),structured=await engine.structuredPages(pdf,hash);
  return {paperId,attachmentId:attachment.id,sourceHash:hash,title:paper.title,blocks:structured.flatMap((page,i)=>page.blocks.map(b=>({id:b.id,page:i+1,text:b.text,section:b.sectionTitle||'',x:b.x,y:b.y,width:b.width,height:b.height,pageWidth:page.width,pageHeight:page.height})))};
}
async function compareConfirm(){
  const ids=[...batchSelection].filter(id=>papers.some(p=>p.id===id));
  if(ids.length<2||ids.length>5){toast(tr('비교할 자료를 2~5개 선택하세요.'));return;}
  const groups=await readyModelGroups({onRefresh:()=>refreshModelChoice('ai-model')});if(!groups)return;
  toast(tr('선택한 자료의 본문을 읽는 중입니다.'));const items=[];
  for(const id of ids){const item=await blocksFor(id);if(!item){toast(tr('“{title}”에 PDF가 없어 비교할 수 없습니다.',{title:papers.find(p=>p.id===id)?.title}));return;}items.push(item);}
  comparePending=items;const chars=items.map(i=>i.blocks.reduce((n,b)=>n+b.text.length,0));
  modal(tr('자료 비교'),`<p>${items.map((item,i)=>tr('{title} ({chars}자)',{title:esc(item.title),n:chars[i],chars:chars[i].toLocaleString(appI18n.uiLocale())})).join('<br>')}</p><p class="small muted">${tr('자료마다 최대 {budget}자까지 앞부분부터 보냅니다. 넘는 자료는 결과에 “일부만 처리”로 표시합니다. 각 칸은 자기 자료의 문단만 근거로 달 수 있습니다.',{budget:`<span data-budget-compare="${items.length}"></span>`})}</p><label for="compare-question">${tr('비교 관점 (선택)')}</label><input id="compare-question" placeholder="${tr('예: 실험 설계와 표본 크기')}">${modelField('ai-model',groups,aiPreferredChoice(groups))}`,btn(tr('취소'),'close')+btn(tr('보내기'),'ai-compare-send','primary'));showModelNotice('ai-model');
}
function compareTable(r){
  return `<p class="small muted">${esc(r.model)} · ${esc(new Date(r.createdAt).toLocaleString(appI18n.uiLocale()))}${r.question?` · ${tr('관점: {question}',{question:esc(r.question)})}`:''}</p><div class="compare-scroll"><table class="compare-table"><thead><tr><th></th>${r.papers.map(p=>`<th>${esc(p.title)}${p.coverage.partial?`<br><small class="pill amber">${tr('일부만 처리: {done}/{total}쪽',{done:Number(p.coverage.pages?.length)||0,total:Number(p.coverage.totalPages)||0})}</small>`:''}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row=>`<tr><th>${esc(row.aspect)}</th>${row.cells.map(c=>`<td class="${c.unsupported?'unsupported':''}">${c.text?`<span class="basis ${basisClass(c)}">${c.basis==='model'?tr('모델 해석'):tr('원문 진술')}</span> ${esc(c.text)} ${c.evidence.map(e=>`<button class="evidence" data-compare-paper="${esc(c.paperId)}" data-compare-page="${pageNumber(e)}" title="${esc(e.quote)}">p.${pageNumber(e)}</button>`).join('')}`:'—'}${c.unsupported&&c.text?` <span class="pill amber">${tr('근거 부족')}</span>`:''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${r.rejected?.length?`<p class="small muted">${tr('다른 자료나 없는 문단을 가리킨 근거 {n}개는 제외했습니다.',{n:r.rejected.length})}</p>`:''}`;
}
Object.assign(actions,{
  'ai-compare':runDesktop(compareConfirm),
  'ai-compare-send':runDesktop(async()=>{const items=comparePending,choice=chosenModel('ai-model'),model=choice?.model,question=document.querySelector('#compare-question')?.value||'';if(!items||!model)return;rememberChoice(choice,'ai');comparePending=null;dialog.close();toast(tr('자료를 비교하는 중입니다.'));
    lastComparison=await window.appApi.aiCompare(state.storageKey,model,items,question,choice.connection);modal(tr('자료 비교 결과'),compareTable(lastComparison),btn(tr('메모에 추가'),'compare-adopt')+btn(tr('닫기'),'close','primary'));dialog.classList.add('compare-dialog');}),
  // Adopting writes the table, with pages, into each compared paper's memo.
  'compare-adopt':runDesktop(async()=>{const r=lastComparison;if(!r)return;for(const [i,p] of r.papers.entries()){const lines=r.rows.map(row=>{const c=row.cells[i];return c.text?`• ${row.aspect}: ${c.text}${c.evidence.length?' ['+[...new Set(c.evidence.map(e=>'p.'+e.page))].join(', ')+']':''}`:'';}).filter(Boolean);const others=r.papers.filter((_,j)=>j!==i).map(o=>o.title).join(', ');const key=`${p.paperId}-메모`;notes[key]=(notes[key]?notes[key]+'\n\n':'')+`[${memoLabels().memoLabel('compareHead',resultLanguage(r),{model:r.model,others})}]\n`+lines.join('\n');}await desktopNotes();dialog.close();toast(tr('비교 결과를 각 자료의 메모 끝에 추가했습니다.'));}) // i18n:keep — stored memo key
});
document.addEventListener('click',event=>{const chip=event.target.closest('[data-compare-paper]');if(!chip)return;const paperId=Number(chip.dataset.comparePaper),page=Number(chip.dataset.comparePage);dialog.close();runDesktop(async()=>{await openItemFile(paperId);const container=document.querySelector('.original-pages');if(container)container.restorePage=page;})();});
