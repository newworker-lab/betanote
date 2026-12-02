// The title bar this screen draws (Windows and Linux main window, main.cjs customTitleBar), as VS Code and Slack do:
// the menus at the left, the window's title in the middle, and the window buttons at the right, all in the bar. It holds no menus of its own: a menu pressed opens the app menu's own submenu under it
// (menu-popup), so the items, their shortcuts and what they do are the app menu's (main.cjs buildMenu). The bar is the
// place the window is dragged by. Keys: Alt alone moves to the menus (← → between them, Enter or ↓ opens one, Esc
// leaves); Alt with a menu's letter (파일(&F) → Alt+F) opens it.
(function () {
  const chrome = window.appApi?.windowChrome;
  if (!chrome?.titleBar) return;
  document.documentElement.style.setProperty('--titlebar-h', `${chrome.height}px`);
  document.body.classList.add('has-titlebar');
  const bar = document.createElement('header'); bar.className = 'app-titlebar';
  bar.innerHTML = `<nav class="titlebar-menus" role="menubar" aria-label="${tr('메뉴')}"></nav><div class="titlebar-title"></div><div class="titlebar-room"></div>`;
  document.body.prepend(bar);
  const nav = bar.querySelector('.titlebar-menus'), title = bar.querySelector('.titlebar-title');
  let menus = [];
  // "파일(&F)" → 파일, F; "&File" → File, F.
  const named = label => { const m = /\(&(.)\)|&(.)/.exec(label); return { text: label.replace(/\(&.\)/, '').replace(/&(.)/, '$1').trim(), key: (m?.[1] || m?.[2] || '').toLowerCase() }; };
  const buttons = () => [...nav.querySelectorAll('[data-titlebar-menu]')];
  async function load() {
    menus = (await window.appApi.menuItems()).map(item => named(item.label));
    nav.innerHTML = menus.map((m, i) => `<button type="button" role="menuitem" aria-haspopup="true" aria-expanded="false" data-titlebar-menu="${i}" tabindex="${i ? -1 : 0}"${m.key ? ` aria-keyshortcuts="Alt+${m.key.toUpperCase()}"` : ''}>${esc(m.text)}</button>`).join('');
  }
  // The submenu opens under its button (window coordinates); the button shows it is open until it closes.
  function openMenu(i) {
    const button = buttons()[i]; if (!button) return;
    const r = button.getBoundingClientRect(); button.setAttribute('aria-expanded', 'true');
    window.appApi.menuPopup(i, r.left, r.bottom).catch(() => button.setAttribute('aria-expanded', 'false'));
  }
  window.appApi.onMenuClosed(i => buttons()[i]?.setAttribute('aria-expanded', 'false'));
  window.appApi.onMenuChanged(() => load().catch(() => {}));
  // In full screen the bar goes, and the app has the whole height.
  window.appApi.onWindowFullScreen?.(on => document.body.classList.toggle('window-full-screen', on));
  nav.addEventListener('click', event => { const b = event.target.closest('[data-titlebar-menu]'); if (b) openMenu(Number(b.dataset.titlebarMenu)); });
  nav.addEventListener('keydown', event => {
    const list = buttons(), at = list.indexOf(event.target); if (at < 0) return;
    const go = n => { const next = list[(n + list.length) % list.length]; list.forEach(b => { b.tabIndex = b === next ? 0 : -1; }); next.focus(); };
    if (event.key === 'ArrowRight') { event.preventDefault(); go(at + 1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); go(at - 1); }
    else if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openMenu(at); }
    else if (event.key === 'Escape') { event.preventDefault(); event.target.blur(); }
  });
  // Alt alone (pressed and let go with nothing else) moves to the menus; Alt and a menu's letter opens that menu.
  let altAlone = false;
  window.addEventListener('keydown', event => {
    if (event.key === 'Alt') { altAlone = !event.ctrlKey && !event.metaKey && !event.shiftKey; return; }
    altAlone = false;
    if (!event.altKey || event.ctrlKey || event.metaKey || event.isComposing || document.querySelector('dialog[open]')) return;
    const i = menus.findIndex(m => m.key && m.key === event.key.toLowerCase()); if (i < 0) return;
    event.preventDefault(); event.stopPropagation(); openMenu(i);
  }, true);
  window.addEventListener('keyup', event => {
    if (event.key !== 'Alt' || !altAlone) return; altAlone = false;
    if (document.querySelector('dialog[open]')) return;
    const first = buttons().find(b => b.tabIndex === 0) || buttons()[0]; if (!first) return;
    event.preventDefault(); if (nav.contains(document.activeElement)) document.activeElement.blur(); else first.focus();
  }, true);
  window.addEventListener('blur', () => { altAlone = false; });
  // The window's title (the page's), in the middle.
  const showTitle = () => { title.textContent = document.title || globalThis.appName?.name || ''; };
  new MutationObserver(showTitle).observe(document.querySelector('title') || document.head, { childList: true, characterData: true, subtree: true }); showTitle();
  // The window buttons, drawn in the bar (its colours, the theme's): minimize, maximize or restore, close.
  const room = bar.querySelector('.titlebar-room');
  const glyph = { minimize: '<path d="M4 8.5h8"/>', maximize: '<rect x="4" y="4" width="8" height="8" rx="1"/>', restore: '<rect x="4" y="6" width="6.5" height="6.5" rx="1"/><path d="M6 6V4.5A.5.5 0 0 1 6.5 4H11a1 1 0 0 1 1 1v4.5a.5.5 0 0 1-.5.5H10.5"/>', close: '<path d="m4.5 4.5 7 7m0-7-7 7"/>' };
  const controls = maximized => [['minimize', tr('최소화')], ['maximize', maximized ? tr('이전 크기로') : tr('최대화'), maximized ? 'restore' : 'maximize'], ['close', tr('닫기')]]
    .map(([what, label, look = what]) => `<button type="button" class="titlebar-control titlebar-${what}" data-window-control="${what}" title="${label}" aria-label="${label}"><svg viewBox="0 0 16 16" aria-hidden="true">${glyph[look]}</svg></button>`).join('');
  room.innerHTML = controls(chrome.maximized === true); room.setAttribute('role', 'group'); room.setAttribute('aria-label', tr('창'));
  window.appApi.onWindowMaximized?.(on => { room.innerHTML = controls(on); });
  room.addEventListener('click', event => { const b = event.target.closest('[data-window-control]'); if (b) window.appApi.windowControl(b.dataset.windowControl).catch(() => {}); });
  load().catch(() => {});
})();
