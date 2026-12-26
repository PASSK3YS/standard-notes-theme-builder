function mountSample(frame, onReady) {
  const sampleMarkup = String.raw`
  <style>
    @layer sample {
      #snKC{--edge:var(--border);--link:var(--accent);--paper:var(--bg-solid);--mono:var(--font);color:var(--text);container-type:inline-size}
#snKC button,#snKC summary{cursor:pointer}
#snKC summary{color:var(--link)}
#snKC .app input{width:100%}
#snKC .app :focus-visible{outline:2px solid var(--tone);outline-offset:1px}
#snKC .results p{color:inherit}
#snKC details input{font:13px var(--mono)}
#snKC .choices{display:flex;gap:6px;flex-wrap:wrap;margin:19px 0 12px}
#snKC button{font:500 12px system-ui;background:transparent;color:inherit;border:1px solid var(--edge);border-radius:7px;min-height:44px;padding:7px 10px;display:flex;align-items:center;gap:6px}
#snKC button[aria-pressed=true]{border-color:var(--link);box-shadow:inset 0 0 0 1px var(--link);font-weight:700}
#snKC .choices i,#snKC .picker i{width:18px;height:18px;border-radius:50%;border:1px solid #8887}
#snKC .app{background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:10px;overflow:hidden;font:13px/1.55 Lato,Arial,sans-serif}
#snKC .actions{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin:14px 0}
#snKC details{border-top:1px dashed var(--edge);padding-top:12px;font-size:13px}
#snKC input{width:100%;box-sizing:border-box;color:inherit;background:transparent;padding:9px;border:1px solid var(--edge)}
#snKC .choices button,#snKC .actions button,#snKC summary,#snKC .actions a{font:12px var(--mono)}
#snKC .actions b{font:600 16px var(--mono);color:var(--link);margin-right:auto}
#snKC .actions button{background:var(--link);color:var(--paper);font-weight:700}
#snKC .app{font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;border-radius:5px;box-shadow:0 0 0 3px #8882;--sel:color-mix(in srgb,var(--tone) 15%,var(--side))}
#snKC .app *{box-sizing:border-box}
#snKC .search > span{display:flex;align-items:center}
#snKC #editor-content,#snKC #plain-editor{display:flex;flex:1;min-width:0;flex-direction:column}
#snKC .app button,#snKC .app input,#snKC .app textarea{font:inherit;color:inherit;border:0;background:none;min-height:0;min-width:0;padding:0;border-radius:0}
#snKC .app button{display:flex;align-items:center;text-align:left;gap:8px;padding:8px;border-radius:5px}
#snKC .app button:hover,#snKC .app button[aria-pressed=true]{background:var(--sel);box-shadow:none}
#snKC .app svg{width:16px;height:16px;flex:none}
#snKC .panes{display:grid;grid-template-columns:20% 29% minmax(0,1fr);min-height:400px}
#snKC .panes>div{min-width:0}
#snKC .folders{background:var(--side);padding:12px 8px;border-right:1px solid var(--line)}
#snKC .folders button{width:100%}
#snKC .folders small{margin-left:auto}
#snKC .folders h4{margin:19px 8px 6px;font-weight:600;font-size:12px;color:inherit;opacity:.8}
#snKC .folders .brand{display:flex;align-items:center;gap:7px;padding:3px 6px 17px;font-weight:600}
#snKC .lock{background:var(--tone);color:var(--bg);display:grid;place-items:center;width:25px;height:25px;border-radius:50%;flex:none}
#snKC .index{border-right:1px solid var(--line)}
#snKC .lineup,#snKC .tools,#snKC .search,#snKC .foot{display:flex;align-items:center;gap:6px}
#snKC .lineup{padding:10px 9px 4px 14px;font-size:16px}
#snKC .lineup b{margin-right:auto}
#snKC .app .add{background:var(--tone);color:var(--bg);padding:5px}
#snKC .search{margin:5px 10px 12px;background:var(--side);padding:7px 9px;border:1px solid var(--line);border-radius:6px}
#snKC .app input::placeholder,#snKC .app textarea::placeholder{color:inherit;opacity:.65}
#snKC .app .results button{display:block;width:100%;padding:12px 14px;border-radius:0;border-top:1px solid var(--line)}
#snKC .results button[aria-pressed=true]{box-shadow:inset 3px 0 var(--tone)}
#snKC .results span,#snKC .results b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#snKC .results span{opacity:.8;margin:3px 0;font-size:12px}
#snKC .results small{font-size:11px;opacity:.8}
#snKC .editor{display:flex;flex-direction:column;padding:0 18px 10px}
#snKC .tools{min-height:44px;border-bottom:1px solid var(--line);margin:0 -18px 15px;padding:0 10px;font-size:12px;flex-wrap:wrap}
#snKC .tools .pin{margin-left:auto}
#snKC .app .title{font-size:21px;font-weight:650;letter-spacing:-.5px;width:100%;margin:2px 0 7px}
#snKC .app .category{color:var(--tone);font-size:12px;margin-bottom:16px;display:flex;align-items:center;gap:5px}
#snKC .app textarea{width:100%;flex:1;resize:vertical;min-height:244px;font-size:14px;line-height:1.65;color:var(--body);caret-color:var(--tone)}
#snKC .app ::selection{background:var(--tone);color:var(--bg)}
#snKC .foot{background:var(--side);border-top:1px solid var(--line);padding:7px 12px;font-size:12px;flex-wrap:wrap}
#snKC .foot output{margin-left:auto;color:inherit}
#snKC .app .mobile{display:none}
#snKC .app [hidden]{display:none!important}
#snKC .results p{padding:12px}
@container(max-width:710px){#snKC .panes{grid-template-columns:36% minmax(0,1fr)}#snKC .folders{display:none}#snKC .app .mobile{display:flex}#snKC .app .backlist{display:none}#snKC .app.showfolders .folders{display:block}#snKC .app.showfolders .index{display:none}}
@container(max-width:510px){#snKC .panes{display:block}#snKC .app .backlist{display:flex}#snKC .app:not(.showlist) .index,#snKC .app.showlist .editor{display:none}#snKC .app .editor textarea{min-height:290px}#snKC .app .editor{padding-inline:14px}#snKC .tools{margin-inline:-14px}#snKC .app .title{font-size:19px}}
#snKC .app.focus .panes{grid-template-columns:100%}
#snKC .app.focus .folders,#snKC .app.focus .index{display:none}
#snKC .app .folders button{overflow-wrap:anywhere;gap:5px}

#snKC .choices small,#snKC .picker small{font-size:10px;color:var(--text-muted);border:1px solid var(--edge);padding:2px 4px;border-radius:4px}
#snKC .choices button{max-width:100%;flex-wrap:wrap}
#snKC .picker{display:none}
@container(max-width:620px){
  #snKC .choices{display:none}
  #snKC .picker{
    display:flex;position:relative;align-items:center;gap:8px;flex-wrap:wrap;
    margin:18px 0 14px;padding:10px 32px 10px 12px;min-height:48px;
    border:1px solid var(--edge);border-radius:7px;font:600 13px var(--mono);
  }
  #snKC .picker::after{
    content:"";position:absolute;right:15px;top:calc(50% - 6px);
    width:7px;height:7px;border:solid var(--link);border-width:0 2px 2px 0;
    transform:rotate(45deg);pointer-events:none;
  }
  #snKC .picker:focus-within{outline:2px solid var(--link);outline-offset:2px}
  #snKC .picker select{
    position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px;
  }
  #snKC .actions{display:grid;grid-template-columns:1fr 2fr;gap:8px}
  #snKC .actions b{grid-column:1/-1;font-size:14px}
  #snKC .actions a,#snKC .actions button{
    display:flex;align-items:center;justify-content:center;text-align:center;
    min-height:48px;padding:8px 4px;border:1px solid var(--edge);border-radius:7px;
  }
  #snKC summary{min-height:44px;padding-block:10px}
}
#snKC .app[data-effect] :is(.folders,.index) button:focus-visible{outline-offset:-2px}

#snKC .app[data-effect="terminal"]{
  --sel:#20382b;
  --phosphor:#a3f8c2;
  --glow:rgb(117 246 169 / 23%);
  --scan:repeating-linear-gradient(to bottom,transparent 0 2px,rgb(0 0 0 / 18%) 2px 3px);
  --console:"Cascadia Mono",Consolas,"Liberation Mono",monospace;
  font-family:Lato,sans-serif;
}
#snKC [data-effect="terminal"] :is(.folders,.results){
  background-image:var(--scan),radial-gradient(ellipse at 20% 0%,#1e3629,transparent 70%);
}
#snKC [data-effect="terminal"] .folders,
#snKC [data-effect="terminal"] .search input{font-family:var(--console)}
#snKC [data-effect="terminal"] .folders h4{
  color:var(--phosphor);letter-spacing:.11em;text-transform:uppercase;
  text-shadow:0 0 9px var(--glow);opacity:1;
}
#snKC [data-effect="terminal"] .folders button[aria-pressed=true]{
  background-image:linear-gradient(90deg,rgb(117 246 169 / 12%),transparent 90%);
  box-shadow:inset 2px 0 var(--phosphor);
}
#snKC [data-effect="terminal"] .search{
  background:var(--scan) #0b1711;border-radius:2px;box-shadow:inset 0 1px 6px #070d09;
  caret-color:var(--phosphor);
}
#snKC [data-effect="terminal"] .search svg{display:none}
#snKC [data-effect="terminal"] .search::before{
  content:"›_" / "";color:var(--phosphor);font:600 18px/1 var(--console);text-shadow:0 0 8px var(--glow);
}
#snKC [data-effect="terminal"] .search:focus-within{
  border-color:var(--phosphor);box-shadow:inset 0 1px 6px #070d09,0 0 10px var(--glow);
}
#snKC [data-effect="terminal"] :is(.folders,.index) :focus-visible{outline-color:var(--phosphor)}
#snKC [data-effect="terminal"] .results button[aria-pressed=true]{
  background:var(--scan),linear-gradient(90deg,rgb(117 246 169 / 19%),transparent 90%) #192b22;
  box-shadow:inset 3px 0 var(--phosphor),inset 10px 0 16px -12px var(--phosphor),inset 0 1px rgb(163 248 194 / 17%);
}

#snKC .app[data-effect="glass"]{--sel:#302644}
#snKC [data-effect="glass"] .folders{
  background:radial-gradient(ellipse at 0 0,rgb(158 121 240 / 12%),transparent 64%) #181523;
}
#snKC [data-effect="glass"] .editor{background:#14131d}
#snKC [data-effect="glass"] :is(.lineup,.tools){
  background-image:linear-gradient(105deg,rgb(179 147 255 / 8%),transparent 75%);
  border-bottom-color:#3e354e;
}
#snKC [data-effect="glass"] :is(.folders h4,.lineup,.tools){box-shadow:inset 0 -1px rgb(192 162 255 / 15%)}
#snKC [data-effect="glass"] .search{border-color:#514662;border-radius:7px}
#snKC [data-effect="glass"] .search:focus-within{border-color:var(--tone)}
#snKC [data-effect="glass"] .folders button[aria-pressed=true]{box-shadow:inset 2px 0 var(--tone)}
#snKC [data-effect="glass"] .results button[aria-pressed=true]{
  background:linear-gradient(90deg,rgb(186 151 255 / 13%),transparent 70%) #2b223d;
  box-shadow:inset 3px 0 var(--tone),inset 0 1px rgb(211 190 255 / 14%);
}

      /* Only used inside the sample sandbox. The sample UI sits in a lower
   cascade layer so the exported theme can override its defaults. */
body { margin: 0; }
#snKC .app {
  --bg: var(--sn-stylekit-background-color);
  --side: var(--sn-stylekit-secondary-background-color);
  --fg: var(--sn-stylekit-foreground-color);
  --line: var(--sn-stylekit-border-color);
  --body: var(--sn-stylekit-editor-foreground-color, var(--fg));
  --tone: var(--sn-stylekit-info-color);
  --sel: var(--sn-stylekit-contrast-background-color);
  --radius: var(--sn-stylekit-general-border-radius);
  display: flex;
  flex-direction: column;
  height: 100vh;
  border-radius: 10px;
  box-shadow: none;
  font: 14px/1.45 system-ui, sans-serif;
  scrollbar-color: var(--sn-stylekit-scrollbar-thumb-color) var(--sn-stylekit-scrollbar-track-color, transparent);
}
#snKC .app .panes { flex: 1; min-height: 0; }
#snKC .panes > div { overflow: auto; }
#snKC .folders, #snKC .foot {
  color: var(--sn-stylekit-secondary-foreground-color);
  border-color: var(--sn-stylekit-secondary-border-color);
}
#snKC .brand { line-height: 1.2; }
#snKC .app .folders button { padding-block: 7px; }
#snKC .app .tag.selected { background-color: var(--navigation-item-selected-background-color); }
#snKC .app .tag:hover { background-color: var(--sn-stylekit-secondary-contrast-background-color); }
#snKC .app :is(.search, button, .lock) { border-radius: var(--radius); }
#snKC .app :is(.add, .lock) { color: var(--sn-stylekit-info-contrast-color); }
#snKC .app .search { border-color: var(--sn-stylekit-input-border-color); }
#snKC .app .results button {
  padding-block: 8px;
  border-left: 2px solid transparent;
  border-radius: 0;
}
#snKC .app .results button.selected {
  box-shadow: none;
  border-left-color: var(--tone);
  background-color: var(--item-cell-selected-background-color, var(--sel));
  color: var(--sn-stylekit-contrast-foreground-color);
}
#snKC .app .results span { font-size: 13px; margin: 1px 0; }
#snKC .app .results small { font-size: 12px; }
#snKC .app .results :is(small, span) { color: var(--sn-stylekit-passive-color-1); opacity: 1; }
#snKC .app :is(input, textarea)::placeholder { color: var(--sn-stylekit-input-placeholder-color); opacity: 1; }
#snKC .editor { background: var(--sn-stylekit-editor-background-color); }
#snKC #editor-content { background: var(--editor-pane-background-color, transparent); }
#snKC .app .title { font-size: 23px; flex-shrink: 0; }
#snKC .app textarea { resize: none; min-height: 140px; }
#snKC .app ::selection { color: var(--sn-stylekit-info-contrast-color); }
#snKC .foot { padding: 10px 14px; }
@media (min-width: 711px) {
  #snKC .panes { grid-template-columns: 21% 29% minmax(0, 1fr); }
}
@media (max-width: 510px) {
  #snKC .app .panes > div { height: 100%; }
  #snKC .app .title { font-size: 19px; }
  #snKC .app .editor textarea { min-height: 160px; }
}
#snKC .editor-picker { position: relative; }
#snKC .editor-picker > button::after { content: "▾"; }
#snKC [data-popover] {
  position: absolute;
  z-index: 2;
  top: 100%;
  left: 0;
  width: 150px;
}
#snKC .overflow-y-auto {
  padding: 5px;
  background: var(--side);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: 0 4px 14px var(--sn-stylekit-shadow-color);
}
#snKC .overflow-y-auto button { width: 100%; }
#snKC #blocks-editor { color: var(--sn-stylekit-paragraph-text-color); }
#snKC #blocks-editor p { margin: 0 0 1em; }
#snKC #blocks-editor h2 { margin: .7em 0 0; font-size: 1.25em; }
#snKC #blocks-editor ul { margin: .3em 0; padding-left: 1.4em; }
#snKC #blocks-editor li::marker { color: var(--tone); }
@media (max-width: 510px) {
  #snKC .tools { gap: 2px; padding-inline: 4px; }
  #snKC .app .tools button { min-height: 40px; min-width: 36px; }
  #snKC .app .folders button { min-height: 40px; }
  #snKC .app .search input { font-size: 16px; }
}
@media (max-height: 300px) {
  #snKC .app .foot { display: none; }
  #snKC .app .editor textarea { min-height: 72px; }
}

    }
  </style>
  <div id="snKC"><div class="app" id="app-group-root">
<div class="panes">
<div class="folders" id="navigation"><div id="navigation-content">
<div class="brand"><span class="lock"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 15v2"/></svg></span>Standard Notes</div>
<button class="mobile closefolders">← Back to notes</button>
<button class="tag" data-filter="Notes"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 3h15v18H5zM3 7h4M3 12h4M3 17h4"/></svg>Notes<small></small></button>
<button class="tag" data-filter="Files"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 2h9l5 5v15H5zM14 2v6h5"/></svg>Files<small></small></button>
<h4 class="section-title-bar">Views</h4>
<button class="tag" data-filter="Pinned"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M9 3h6v8l4 5H5l4-5zM12 16v6M7 3h10"/></svg>Pinned<small></small></button>
<button class="tag" data-filter="Untagged"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 3h9l10 10-9 9L3 12zM8 8h.5"/></svg>Untagged<small></small></button>
<button class="tag" data-filter="Archived"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 4h20v4H2zM4 8v13h16V8M10 12h4"/></svg>Archived<small></small></button>
<button class="tag" data-filter="Trash"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>Trash<small></small></button>
<h4 class="section-title-bar">Tags</h4>
<button class="tag" data-filter="Personal"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 9h17M3 15h17M10 3L7 21M17 3l-3 18"/></svg>Personal<small></small></button>
<button class="tag" data-filter="Projects"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 9h17M3 15h17M10 3L7 21M17 3l-3 18"/></svg>Projects<small></small></button>
<button class="tag" data-filter="Travel"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 9h17M3 15h17M10 3L7 21M17 3l-3 18"/></svg>Travel<small></small></button>
</div>
</div>
<div class="index" id="items-column">
<div class="lineup" id="items-title-bar"><button class="mobile openfolders" aria-label="Show views"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 5h18M3 12h18M3 19h18"/></svg></button><b>Notes</b><button class="add" aria-label="New sample note"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 12h16M12 4v16"/></svg></button></div>
<label class="search"><span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6"/></svg></span><input id="search-bar" type="search" placeholder="Search notes" aria-label="Search sample notes"></label>
<div class="results" id="notes-scrollable" tabindex="0"></div></div>
<div class="editor" id="editor-column">
<div class="tools content-title-bar"><button class="mobile backlist" aria-label="Show note list"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M20 12H4l7-7M4 12l7 7"/></svg></button><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6"/></svg><span class="editor-name">Plain Text</span><button class="pin" aria-label="Pin note"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M9 3h6v8l4 5H5l4-5zM12 16v6M7 3h10"/></svg></button><button class="archive" aria-label="Archive note"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 4h20v4H2zM4 8v13h16V8M10 12h4"/></svg></button><button class="expand" aria-label="Toggle focus mode"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M14 3h7v7M21 3l-7 7M3 14v7h7M3 21l7-7"/></svg></button></div>
<input id="note-title-editor" class="title" aria-label="Note title" placeholder="Untitled">
<div class="category"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 3h9l10 10-9 9L3 12zM8 8h.5"/></svg><span></span></div>
<div id="editor-content"><div id="plain-editor"><textarea id="note-text-editor" aria-label="Note text" placeholder="Start writing…" spellcheck="false"></textarea></div></div>
</div></div>
<div class="foot" id="footer"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 19q6-8 12 0"/></svg> Local demo · Resets on reload<output></output></div>
</div>
</div>
  <div class="editor-picker">
    <button aria-expanded="false" aria-controls="editor-options" aria-label="Choose preview editor">Plain Text</button>
    <div id="editor-options" data-popover hidden>
      <div class="overflow-y-auto">
        <button aria-pressed="true">Plain Text</button>
        <button aria-pressed="false">Rich text sample</button>
      </div>
    </div>
  </div>
`;
  function startDemo(document) {
    const root=document.getElementById('snKC'),q=s=>root.querySelector(s);
const app=q('.app'),title=q('.title'),body=q('textarea'),search=q('.search input'),results=q('.results');
const filters=[...root.querySelectorAll('[data-filter]')];
const notes=[
{name:'Weekend in Cork',tag:'Travel',date:'Today',pin:true,body:`Take the early train and leave the afternoon free for a walk along the river.

Saturday
☑   Book train tickets
☐   Coffee on MacCurtain Street
☐   Visit the English Market

Sunday
Bring the camera for a morning walk around the marina.`},
{name:'Website ideas',tag:'Projects',date:'Yesterday',body:'Standard Notes themes\n\nTry different palettes on the same note. Keep the title, tags and text in place when the colours change.'},
{name:'Reading list',tag:'Personal',date:'14 Dec',body:'Books for the holidays\n\n• The Hobbit\n• The Left Hand of Darkness\n• The Dispossessed'},
{name:'Daily journal',tag:'Personal',date:'13 Dec',body:'A quiet morning, a long walk and a fresh roll of film.\n\nRemember to collect the prints on Friday.'},
{name:'Quick thoughts',tag:'',date:'10 Dec',body:'Try a new walking route this weekend.'},
{name:'Summer plans',tag:'Travel',date:'June',arch:true,body:'Bring the small camera.'}];
let active=notes[0],view='Notes';
function matches(n,v){if(v==='Archived')return !!n.arch;if(n.arch)return false;return v==='Notes'||v===n.tag||(v==='Pinned'&&n.pin)||(v==='Untagged'&&!n.tag)}
function draw(){
q('.lineup b').textContent=view;
filters.forEach(f=>{f.classList.toggle('selected',view===f.dataset.filter);f.setAttribute('aria-pressed',String(view===f.dataset.filter));f.querySelector('small').textContent=notes.filter(n=>matches(n,f.dataset.filter)).length});
const items=notes.filter(n=>matches(n,view)&&(n.name+' '+n.body).toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>Number(!!b.pin)-Number(!!a.pin));
results.replaceChildren();
for(const n of items){
const b=document.createElement('button');b.className='content-list-item border-l-2';b.classList.toggle('selected',n===active);b.setAttribute('aria-pressed',String(n===active));
for(const [k,v] of [['b',n.name||'Untitled'],['span',n.body||'Empty note'],['small',[n.pin?'Pinned':'',n.date,n.tag].filter(Boolean).join(' · ')]]){const el=document.createElement(k);el.textContent=v;b.append(el)}
b.onclick=()=>openNote(n);results.append(b)}
if(!items.length){const p=document.createElement('p');p.textContent=view==='Files'?'No sample files':'No matching notes';results.append(p)}
q('.pin').setAttribute('aria-pressed',String(!!active.pin));q('.archive').setAttribute('aria-pressed',String(!!active.arch));
q('.archive').setAttribute('aria-label',active.arch?'Restore note':'Archive note');
q('output').textContent=(active.body.match(/\S+/g)||[]).length+' words · '+active.body.length+' characters';
}
function openNote(n){active=n;title.value=n.name;body.value=n.body;q('.category span').textContent=n.tag||'Untagged';app.classList.remove('showlist','showfolders');draw();app.dispatchEvent(new Event('preview-note-opened'))}
function filter(v){view=v;search.value='';app.classList.remove('showfolders');draw()}
filters.forEach(f=>f.onclick=()=>filter(f.dataset.filter));
search.oninput=draw;
title.oninput=body.oninput=()=>{active.name=title.value;active.body=body.value;draw()};
q('.pin').onclick=()=>{active.pin=!active.pin;draw()};
q('.archive').onclick=()=>{active.arch=!active.arch;filter(active.arch?'Archived':'Notes')};
q('.add').onclick=()=>{const n={name:'',tag:['Travel','Projects','Personal'].includes(view)?view:'',body:'',date:'Now'};notes.unshift(n);filter('Notes');openNote(n);title.focus()};
q('.openfolders').onclick=()=>app.classList.add('showfolders');
q('.closefolders').onclick=()=>app.classList.remove('showfolders');
q('.backlist').onclick=()=>{app.classList.remove('focus');q('.expand').setAttribute('aria-pressed','false');app.classList.add('showlist')};
q('.expand').onclick=()=>q('.expand').setAttribute('aria-pressed',app.classList.toggle('focus'));
openNote(active);

    return app;
  }
  // Only static markup goes into srcdoc. Scripts, network access and navigation
  // outside the frame stay disabled, even when opening a third-party project.
  frame.addEventListener("load", () => {
    const doc = frame.contentDocument;
    const template = document.createElement("template");
    template.innerHTML = sampleMarkup;
    const content = doc.importNode(template.content, true);
    doc.head.append(content.querySelector("style"));
    doc.body.append(content);
    onReady(startDemo(doc));
  }, { once: true });
  frame.srcdoc = `<!doctype html><html lang="en"><head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
    <title>Theme preview</title></head><body></body></html>`;
}
