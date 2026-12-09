// Pure PDF text and mathematical notation helpers, shared by screen and export.
(function(root){
  // The marks a text carries through its translation: subscripts and superscripts, and words set in bold (<b>), in italics (<i>) or in
  // a typewriter face (<tt>) inside a paragraph that is not (pdf-layout.js marksOf, translation-core.cjs tagMarks).
  // The tags, and a drawing's marker (⟦g:page:x:y:width:height⟧), each written once: every reading of them is made here.
  const INLINE_TAGS='sub|sup|b|tt|i',GRAPHIC_MARK='⟦g:\\d+:\\d+:\\d+:\\d+:\\d+⟧';
  const SCRIPT_TAG=new RegExp('(<\\/?(?:'+INLINE_TAGS+')>)'),ONE_TAG=new RegExp('^<(\\/?)('+INLINE_TAGS+')>$'),ANY_TAG=new RegExp('<\\/?(?:'+INLINE_TAGS+')>','g'),UNCUT=new RegExp('<(sub|sup)>[\\s\\S]*?<\\/\\1>|<\\/?(?:'+INLINE_TAGS+')>|'+GRAPHIC_MARK,'g');
  function scriptTokens(text){
    const out=[],stack=[];
    for(const piece of String(text??'').split(SCRIPT_TAG)){
      const tag=ONE_TAG.exec(piece);
      if(!tag){if(piece)out.push({text:piece,tags:[...stack]});continue;}
      if(!tag[1]){if(stack.length<3)stack.push(tag[2]);}
      else if(stack.at(-1)===tag[2])stack.pop();
    }
    return out;
  }
  function plainScripts(text){return String(text??'').replace(ANY_TAG,'');}
  // The one HTML text/attribute escaper for the renderer and main-process exports.
  const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // Math drawn as graphics travels as ⟦g:page:x:y:width:height⟧; HTML gets a
  // span the page's own pixels fill (screen and print).
  const GRAPHIC_PART=new RegExp('('+GRAPHIC_MARK+')');
  // The marker of a box of a page (page as extractPage numbers pages, from 1; the box in page units).
  function graphicToken(page,x,y,width,height){return '⟦g:'+[page,x,y,width,height].map(v=>Math.max(0,Math.round(v))).join(':')+'⟧';}
  function richHtml(text){
    return String(text??'').split(GRAPHIC_PART).map(part=>{const g=/^⟦g:([\d:]+)⟧$/.exec(part);return g?`<span class="graphic-math" data-graphic="${g[1]}">[수식]</span>`:scriptTokens(part).map(t=>t.tags.map(tag=>`<${tag}>`).join('')+escapeHtml(t.text)+[...t.tags].reverse().map(tag=>`</${tag}>`).join('')).join('');}).join(''); // i18n:keep — inside the translated text (the translation's language), until its picture is drawn
  }
  // Cut positions never fall inside a tag or a marked script.
  function scriptCut(text,index){
    for(const m of String(text??'').matchAll(UNCUT))if(index>m.index&&index<m.index+m[0].length)return false;
    return true;
  }
  // Narrow patterns that read the same anywhere, including translations that
  // copied them: a bound chain "1 \uFFFD r \uFFFD R" is 1 ≤ r ≤ R; "x \uFFFD GP(…)" is a
  // distribution (∼); ";" between short arguments of a function is a comma;
  // with `braces`, "fs2 m; 'mg" (a digit or the ℓ quote inside) is the brace
  // pair {s2 m, 'm}.
  const distribution=/(?:GP|N|MVN|Normal|Gamma|Beta|Uniform|U|Exp|Poisson|Bernoulli|Binomial|Cauchy|Dirichlet|Student|Inv-?Gamma|Half-?Normal|Half-?Cauchy|Log-?Normal)\s?\(/;
  function repairMath(text,braces=false){
    // Elsevier's math fonts also set "≤" as "6": "Δtmin 6 Δt 6 Δtmax", "(0 6 d 6 1)".
    let t=String(text).replace(/(^|[\s(])(\d+|[A-Za-z]) ?\uFFFD ?([A-Za-z]{1,3}) ?\uFFFD ?(?=[\p{L}\p{N}])/gu,'$1$2 ≤ $3 ≤ ')
      .replace(/(^|[\s(])([^\s()]{1,12}) 6 ((?:<\/?su[bp]>)*\p{L}[^\s()]{0,11}) 6 (?=[^\s)])/gu,'$1$2 ≤ $3 ≤ ')
      .replace(new RegExp('(\\S) ?\\uFFFD ?(?='+distribution.source+')','g'),'$1 ∼ ');
    // An argument is up to three words of up to eight visible characters, with
    // any script tags among them. Words split only at a space, so each text has
    // one parse: adjacent short tokens made '(a1; a2; … a8, x)' backtrack for
    // minutes on a paragraph that never closed the list.
    const word="(?:<\\/?su[bp]>)*(?:[\\p{L}\\p{N}'‘’′](?:<\\/?su[bp]>)*){1,8}",group=`${word}(?: ${word}){0,2}`;
    for(let i=0;i<3;i++){const next=t.replace(new RegExp(`([\\p{L}\\p{N}>])\\(( ?${group}(?: ?; ?${group})+)\\)`,'gu'),(_,f,args)=>f+'('+args.replace(/ ?; ?/g,', ')+')');if(next===t)break;t=next;}
    if(braces)t=t.replace(new RegExp(`(^|[\\s(=])f(${group} ?; ?${group} ?)g(?=$|[\\s.,;:)\\]]|[가-힣])`,'gu'),(m,pre,inner)=>/[\d'‘’′]/.test(inner)?pre+'{'+inner.trim().replace(/ ?; ?/g,', ')+'}':m); // i18n:keep — reads Korean in the text
    return t;
  }
  function repairGlyphs(text){
    let t=String(text);
    if(/ð[^ðÞ\n]{0,90}?Þ/.test(t)){
      // Nested pairs ("GPð0; kmðt; t0ÞÞ") resolve from the inside out; inside
      // the math font's brackets ";" is the comma.
      for(let i=0;i<6;i++){const next=t.replace(/ð([^ðÞ\n]{0,90}?)Þ/g,(_,inner)=>'('+inner.replace(/ ?; ?/g,', ')+')');if(next===t)break;t=next;}
      // The same fonts set a prime as a raised "0": a kernel's (t, t0) is (t, t′).
      t=t.replace(/<sup>00<\/sup>/g,'″').replace(/<sup>0<\/sup>/g,'′').replace(/\(([a-z]), \1 ?0\)/g,'($1, $1′)');
      t=t.replace(/(\S) ?þ ?(?=[\p{L}\p{N}([])/gu,'$1 + ').replace(/ ¼ /g,' = ').replace(/(^|[\s(=])À(?=[\p{N}\p{L}(])/gu,'$1−');
      t=repairMath(t,true);
      // The same fonts lose "∼" between operands ("m(t) \uFFFD GP(0, …)").
      t=t.replace(/(\S) [\uFFFD\uE000-\uF8FF] (?=\S)/gu,'$1 ∼ ');
    }else t=repairMath(t);
    t=t.replace(/\uFFFD(?=\s?[\d.])/g,'∼');
    // "¼" between a short operand and a value is the shifted "=" even without
    // a bracket pair in the same line ("yl ¼ fs2l"); "¼ of" stays a quarter.
    t=t.replace(/(^|[\s(])((?:<\/?su[bp]>)*(?:[\p{L}\p{N}′')\]](?:<\/?su[bp]>)*){1,4}) ¼ (?!(?:of|the|a|an|and|or|to|in|cups?|miles?|inch(?:es)?|hours?)\b)(?=\S)/gu,'$1$2 = ');
    // A circumflex extracted before its base letter: "^f(t)" is f̂(t); after a
    // single capital it is the same hat ("R^ < 1.1" is R̂ < 1.1).
    return t.replace(/(^|[\s(])[\^ˆ] ?(\p{L})(?=[\s(,.)<]|$)/gu,'$1$2\u0302').replace(/(^|[\s(])(\p{Lu}) ?[\^ˆ](?=[\s<>=≤≥(),.;:]|$)/gu,'$1$2\u0302');
  }
  const graphemes=new Intl.Segmenter('ko',{granularity:'grapheme'});
  // Scan script spans once, instead of rescanning the entire paragraph at
  // every grapheme while fitting long model responses.
  function splitPoints(value){
    const text=String(value??''),points=[0];
    const spans=[...text.matchAll(/<(sub|sup)>[\s\S]*?<\/\1>|<\/?(?:sub|sup)>/g)];
    let span=0;
    for(const part of graphemes.segment(text)){
      const end=part.index+part.segment.length;
      while(span<spans.length&&end>=spans[span].index+spans[span][0].length)span++;
      if(span===spans.length||end<=spans[span].index)points.push(end);
    }
    return points;
  }
  // Glyphs a PDF gives no character for, in the runs of one page (a paper set in Word with a math font):
  // - A letter of the mathematical alphabets given twice for one glyph ("𝐗𝐗", "𝑥𝑥": the font's table names the
  //   character twice). Where the letters of a font on the page stand doubled (four pairs or more to each one alone: a word of three
  //   glyphs leaves one over), each pair is one letter.
  // - A glyph with no character at all: U+FFFD (a subscript's own small glyph, an accent set over the letter before
  //   it) or a private-use code (a font's tabular figures, "\uE072\uE071\uE071" for 100). What it is cannot be read,
  //   so the run is shown as it is drawn: a marker of the page's picture (⟦g:page:x:y:width:height⟧, as for math read
  //   by OCR) in place of its text. A run of formula (no word of three letters), a short run (four characters or
  //   fewer) or one of up to thirty characters with private-use codes (a table's cell) is taken whole; an accent's
  //   run is joined to the letter under it. A line of prose with one such glyph keeps its text, as before, and so do
  //   a lone symbol-font mark (U+F000 to U+F0FF: a bullet) and the runs of a font without the fault (see faulty).
  const UNREAD=/[\uFFFD\uE000-\uF8FF]/u,MATH_LETTER=/[\u{1D400}-\u{1D7FF}]/u;
  function unreadGlyphs(runs,page){
    if(!Array.isArray(runs)||!runs.some(r=>UNREAD.test(String(r.text))||MATH_LETTER.test(String(r.text))))return runs;
    const tally=new Map();
    for(const r of runs){const chars=[...String(r.text)],t=tally.get(r.fontName)||{pairs:0,singles:0};for(let i=0;i<chars.length;i++){if(!MATH_LETTER.test(chars[i]))continue;if(chars[i+1]===chars[i]){t.pairs++;i++;}else t.singles++;}
      // A run that is one pair and as wide as one letter ("𝑘𝑘" 0.53 em wide; two would take an em) shows the fault by
      // itself: the only math letter of its font on a page (a table's head, "Best lag 𝑘𝑘∗"). Narrow letters (i, j, l,
      // t, f, r) are not asked: two of them are that narrow.
      if(chars.length===2&&chars[0]===chars[1]&&MATH_LETTER.test(chars[0])&&r.fontSize>0&&r.width<r.fontSize*.8&&!/^[ijltfrIJ]$/.test(chars[0].normalize('NFKD')))t.one=(t.one||0)+1;
      tally.set(r.fontName,t);}
    const doubled=name=>{const t=tally.get(name);return Boolean(t&&(t.pairs>=2&&t.singles*4<=t.pairs||t.one&&!t.singles));};
    // Only a font that shows the fault: its math letters doubled, or a run of it with two unread glyphs or more (a
    // number in tabular figures). One unread glyph in an ordinary font is a sign the text repairs read from what
    // stands around it ("3 \uFFFD 5" is 3 ≤ 5 or 3 ∼ 5: repairMath), and stays text.
    const faulty=new Set();for(const r of runs)if(doubled(r.fontName)||([...String(r.text)].filter(c=>UNREAD.test(c)).length>=2))faulty.add(r.fontName);
    const token=(x,y,width,height)=>graphicToken(page,x,y,width,height);
    const out=[];
    for(const run of runs){
      const text=doubled(run.fontName)?String(run.text).replace(/([\u{1D400}-\u{1D7FF}])\1/gu,'$1'):String(run.text),r=text===run.text?run:{...run,text};
      // In such a font a word set in math letters ("do", "Fault") names its first letter for every glyph: once the
      // pairs are one it reads "𝑑𝑑", "𝐹𝐹𝐹𝐹𝐹". A letter still doubled marks a run whose letters cannot be read.
      const chars=[...text].filter(c=>c.trim()),again=text!==run.text&&/([\u{1D400}-\u{1D7FF}])\1/u.test(text),bad=chars.filter(c=>UNREAD.test(c)).length+(again?1:0);
      if(!bad||!(page>0)||!faulty.has(run.fontName)||chars.length===1&&/[\uF000-\uF0FF]/.test(chars[0])){out.push(r);continue;}
      const whole=again||bad===chars.length||chars.length<=4||text.includes('\uFFFD')&&!/[A-Za-z]{3,}/.test(text)||chars.length<=30&&/[\uE000-\uF8FF]/u.test(text);
      if(!whole){out.push(r);continue;}
      // An accent drawn over the letter before it: one drawing with that letter.
      const prev=out.at(-1),over=prev&&bad===chars.length&&chars.length===1&&Math.abs(prev.baseline-r.baseline)<=r.fontSize*.5&&r.x<prev.x+prev.width-.5&&r.x+r.width>prev.x+.5&&[...String(prev.text).replace(/⟦g:[\d:]+⟧/g,'x')].filter(c=>c.trim()).length<=2;
      const box=over?{x:Math.min(prev.x,r.x),y:Math.min(prev.y,r.y),right:Math.max(prev.x+prev.width,r.x+r.width),bottom:Math.max(prev.y+prev.height,r.y+r.height)}:{x:r.x,y:r.y,right:r.x+r.width,bottom:r.y+r.height};
      const made={...(over?prev:r),x:box.x,y:box.y,width:box.right-box.x,height:box.bottom-box.y,text:token(box.x,box.y,box.right-box.x,box.bottom-box.y),unread:true};
      if(over)out[out.length-1]=made;else out.push(made);
    }
    return out;
  }
  const api={INLINE_TAGS,GRAPHIC_MARK,graphicToken,escapeHtml,splitPoints,scriptTokens,plainScripts,richHtml,scriptCut,repairMath,repairGlyphs,unreadGlyphs};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.appPdfText=api;
})(globalThis);
