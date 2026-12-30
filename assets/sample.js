function mountSample(frame, onReady) {
  const sampleMarkup = String.raw`
  <style>
    @layer sample {
body { margin:0 }
#snKC { container-type:inline-size }
.app, .app * { box-sizing:border-box }
.app {
  --bg:var(--sn-stylekit-background-color);
  --side:var(--sn-stylekit-secondary-background-color,var(--bg));
  --fg:var(--sn-stylekit-foreground-color);
  --line:var(--sn-stylekit-border-color);
  --tone:var(--sn-stylekit-info-color);
  --sel:var(--sn-stylekit-contrast-background-color,var(--side));
  --radius:var(--sn-stylekit-general-border-radius,5px);
  --muted:var(--sn-stylekit-passive-color-1,var(--fg));
  display:flex;flex-direction:column;height:100vh;overflow:hidden;border:1px solid var(--line);
  border-radius:10px;background:var(--bg);color:var(--fg);
  font:14px/1.45 var(--sn-stylekit-sans-serif-font,system-ui),system-ui,sans-serif;
  scrollbar-color:var(--sn-stylekit-scrollbar-thumb-color,auto) transparent;
}
.app * { scrollbar-width:thin }
.app [hidden],.mobile { display:none!important }
button,input,textarea { min-width:0;background:none;color:inherit;font:inherit;border:0;padding:0 }
button { cursor:pointer;display:flex;align-items:center;gap:9px;text-align:left }
button:hover { background-color:var(--sel) }
button:focus-visible,.search:focus-within { outline:2px solid var(--tone);outline-offset:-2px }
input,textarea { width:100%;outline:none }
input::placeholder,textarea::placeholder { color:var(--sn-stylekit-input-placeholder-color,var(--muted));opacity:.76 }
svg { width:17px;height:17px;flex:none }
.app ::selection { color:var(--sn-stylekit-info-contrast-color);background:var(--tone) }
.panes { display:grid;grid-template-columns:clamp(155px,17.5%,270px) clamp(226px,31.5%,440px) minmax(0,1fr);min-height:0;flex:1 }
.panes>div { min-width:0;overflow:auto }
.folders,.foot { background:var(--side);color:var(--sn-stylekit-secondary-foreground-color,var(--fg)) }
.folders,.index { border-right:1px solid var(--line) }
#navigation-content { min-height:100%;padding:1px 0 18px }
.section-title-bar { font-size:14px;margin:12px 0 4px;padding:3px 14px;font-weight:650 }
.tag { width:100%;padding:5px 15px;min-height:31px;font-weight:550 }
.tag small { margin-left:auto;font-size:13px;color:var(--muted) }
.tag.selected { background-color:var(--navigation-item-selected-background-color,var(--bg));font-weight:700 }
.tag.selected svg { color:var(--tone) }
.tag[data-filter="Starred"] svg { color:var(--sn-stylekit-warning-color,#eba700);fill:currentColor }
.search,.search>span,.lineup,.tools,.category,.foot,.heading { display:flex;align-items:center;gap:9px }
.search { margin:0 13px 14px;padding:6px 12px;min-height:34px;border:1px solid var(--sn-stylekit-input-border-color,var(--line));border-radius:24px }
.folders .search { margin:14px 12px 6px;background:var(--bg) }
.search svg { color:var(--muted);width:16px }
.index { display:flex;flex-direction:column }
.lineup { padding:12px 13px;gap:9px;font-size:18px }
.lineup b { flex:1;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-weight:650 }
.lineup>svg { width:20px;height:20px }
.lineup button,.tools button { width:32px;height:32px;justify-content:center;flex:none;border-radius:50%;border:1px solid var(--line) }
.lineup .add,.tools .pin[aria-pressed=true] { color:var(--sn-stylekit-info-contrast-color,var(--bg));background:var(--tone);border-color:transparent }
.results { overflow:auto;flex:1;border-top:1px solid var(--line) }
.results p { padding:0 14px }
.results button { width:100%;display:block;position:relative;padding:13px 12px 14px 47px;border-left:2px solid transparent }
.results button::after { content:"";position:absolute;bottom:0;left:47px;right:0;height:1px;background:var(--line) }
/* Only standalone previews need a fallback. The builder uses the exported rule. */
:where(.app:not(.builder-preview)) .results .selected { border-left-color:var(--tone) }
.results .selected { background-color:var(--item-cell-selected-background-color,var(--sel));color:var(--sn-stylekit-contrast-foreground-color,var(--fg)) }
.results b,.results span,.results small { display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap }
.results b { font-size:16px;font-weight:650 }
.results span { margin:2px 0 }
.results small { color:var(--muted);font-size:12px }
.results .pinned { width:15px;height:15px;padding:2px;vertical-align:-1px;background:var(--tone);color:var(--sn-stylekit-info-contrast-color,var(--bg));border-radius:50%;margin-right:5px }
.results .note-icon { position:absolute;top:16px;left:15px;width:19px;height:19px;background:var(--tone);color:var(--sn-stylekit-info-contrast-color,var(--bg));padding:2px;border-radius:3px }
.results .flag { font-style:normal; float:right;font-size:15px;color:var(--sn-stylekit-warning-color,#eba700) }
.results .chip,.category button { display:inline-flex;align-items:center;gap:5px;background:var(--side);border-radius:var(--radius);font-size:12px;padding:3px 7px;margin-top:6px }
.editor { display:flex;flex-direction:column;background:var(--sn-stylekit-editor-background-color,var(--bg)) }
.content-title-bar { padding:13px 14px 11px;border-bottom:1px solid var(--line) }
.heading { justify-content:space-between }
.title { flex:1;font-size:18px;letter-spacing:-.3px;font-weight:650 }
.tools { gap:7px;flex:none }
.tools .expand[aria-pressed=true],.sort[aria-pressed=true] { color:var(--tone) }
.category { flex-wrap:wrap;gap:6px;margin-top:5px }
.category button { margin:0;min-height:24px }
.category svg { width:14px;height:14px }
.category small { color:var(--muted);font-size:12px;opacity:.8 }
.editor-picker { position:relative }
.editor-picker>button { color:var(--tone) }
[data-popover] { position:absolute;z-index:2;top:calc(100% + 5px);right:0;width:158px }
.overflow-y-auto { padding:5px;background:var(--side);border:1px solid var(--line);border-radius:var(--radius);box-shadow:0 4px 14px var(--sn-stylekit-shadow-color,#0002) }
.overflow-y-auto button { width:100%;padding:8px;border-radius:var(--radius);border:0;justify-content:start }
.overflow-y-auto button[aria-pressed=true] { background:var(--sel) }
#editor-content,#plain-editor { display:flex;flex:1;min-height:0;flex-direction:column }
#editor-content { background:var(--editor-pane-background-color,transparent) }
#note-text-editor,#blocks-editor { flex:1;overflow:auto;resize:none;padding:16px;color:var(--sn-stylekit-editor-foreground-color,var(--fg));font:15px/1.58 var(--sn-stylekit-editor-font-family,system-ui,sans-serif);caret-color:var(--tone) }
#blocks-editor { color:var(--sn-stylekit-paragraph-text-color,var(--fg)) }
#blocks-editor p { margin:0 0 1em }
#blocks-editor h2 { margin:.8em 0 0;font-size:1.25em }
#blocks-editor ul { margin:.3em 0;padding-left:1.4em }
#blocks-editor li.task { list-style:none;margin-left:-1.35em;display:flex;align-items:baseline;gap:.5em }
#blocks-editor li.task::before { content:"☐";color:var(--tone);font-size:1.15em }
#blocks-editor li.done::before { content:"☑" }
#blocks-editor li.done { text-decoration:line-through;color:var(--muted) }
#blocks-editor li::marker { color:var(--tone) }
.foot { padding:6px 14px;border-top:1px solid var(--line);font-size:12px }
.foot output { margin-left:auto }
.foot svg { color:var(--tone) }
@media(max-width:930px) {
 .tools,.lineup { gap:4px }
 .heading { flex-wrap:wrap }
 .tools { margin-left:auto }
 .title { min-width:147px }
 .content-title-bar { padding:10px }
 .results button { padding:11px 8px 11px 36px }
 .results b { font-size:14px }
 .results button::after { left:36px }
 .folders .search { margin-inline:8px;padding-inline:8px;gap:6px;font-size:13px }
 .folders .search input:placeholder-shown::-webkit-search-cancel-button { display:none }
 .results .flag { font-size:13px }
 .results .chip { margin-top:4px }
 .results .note-icon { left:9px;top:12px }
 .category small { display:none }
}
@media(max-width:710px) {
 .panes { grid-template-columns:36% minmax(0,1fr) }
 .folders,.showfolders .index { display:none }
 .showfolders .folders { display:block }
 .app .openfolders,.app .closefolders { display:flex!important }
 .closefolders { padding:10px 15px }
 .lineup>svg { display:none }
 .lineup { padding-inline:7px;font-size:16px }
}
@media(max-width:510px) {
 .overflow-y-auto { background:var(--sn-stylekit-passive-color-5,var(--side));padding:10px }
 .overflow-y-auto button { background:var(--bg) }
 .panes { display:block }
 .panes>div { height:100% }
 .app .backlist { display:flex!important }
 .app:not(.showlist) .index,.showlist .editor,.showfolders .editor { display:none }
 .tag { min-height:42px }
 .search input { font-size:16px }
 .results b { font-size:16px }
 .foot { font-size:11px;padding:5px 9px }
 .foot output { display:none }
 .category { margin-top:0 }
 .lineup button,.tools button { min-width:36px;min-height:36px }
 .heading { gap:6px }
 .tools { margin-left:auto }
 .title { font-size:17px;min-width:140px }
 .backlist { justify-content:center;width:32px;height:38px;flex:none }
 .heading { column-gap:4px }
}
@media(max-width:370px) { .heading .title { min-width:70% } .tools { margin-left:auto } }
.app.focus .panes { grid-template-columns:100% }
.app.focus .folders,.app.focus .index { display:none }
}
  </style>
  <div id="snKC"><div class="app" id="app-group-root">
<div class="panes">
<div class="folders" id="navigation"><div id="navigation-content">
<label class="search"><span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6"/></svg></span><input id="tag-search" type="search" placeholder="Search tags" aria-label="Search tags"></label>
<button class="mobile closefolders">← Back to notes</button>
<h4 class="section-title-bar">Views</h4>
<button class="tag" data-filter="Notes"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 3h15v18H5zM3 7h4M3 12h4M3 17h4"/></svg>Notes<small></small></button>
<button class="tag" data-filter="Files"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 6V4h7l2 2h11v14H2z"/></svg>Files<small></small></button>
<button class="tag" data-filter="Starred"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="m12 2 3 7 7 .5-5.5 5 2 7-6.5-4-6.5 4 2-7-5.5-5L9 9Z"/></svg>Starred<small></small></button>
<button class="tag" data-filter="Archived"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 4h20v4H2zM4 8v13h16V8M10 12h4"/></svg>Archived<small></small></button>
<button class="tag" data-filter="Trash"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>Trash<small></small></button>
<button class="tag" data-filter="Untagged"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 3h9l10 10-9 9L3 12zM8 8h.5"/></svg>Untagged<small></small></button>
<h4 class="section-title-bar">Favourites</h4>
<button class="tag searchable" data-filter="Travel"><span aria-hidden="true">✈️</span>Travel<small></small></button>
<button class="tag searchable" data-filter="Projects"><span aria-hidden="true">📂</span>Projects<small></small></button>
<button class="tag searchable" data-filter="Personal"><span aria-hidden="true">📓</span>Personal<small></small></button>
<h4 class="section-title-bar">Folders</h4>
<button class="tag searchable" data-filter="Work"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 6V4h7l2 2h11v14H2z"/></svg>Work<small></small></button>
<button class="tag searchable" data-filter="Ideas"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 6V4h7l2 2h11v14H2z"/></svg>Ideas<small></small></button>
</div>
</div>
<div class="index" id="items-column">
<div class="lineup" id="items-title-bar"><button class="mobile openfolders" aria-label="Show views"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 5h18M3 12h18M3 19h18"/></svg></button><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 3h18v18H3zM7 8h10M7 12h10M7 16h6"/></svg><b>Notes</b><button class="sort" aria-label="Sort by title" title="Sort by title"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 3v18m-3-3 3 3 3-3M10 5h12M10 11h9M10 17h6"/></svg></button><button class="add" aria-label="New sample note"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 12h16M12 4v16"/></svg></button></div>
<label class="search"><span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6"/></svg></span><input id="search-bar" type="search" placeholder="Search…" aria-label="Search sample notes"></label>
<div class="results" id="notes-scrollable" tabindex="0"></div></div>
<div class="editor" id="editor-column">
<div class="content-title-bar"><div class="heading"><button class="mobile backlist" aria-label="Show note list"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M20 12H4l7-7M4 12l7 7"/></svg></button><input id="note-title-editor" class="title" aria-label="Note title" placeholder="Untitled"><div class="tools"><span class="editor-name">Plain Text</span><button class="pin" aria-label="Pin note"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M9 3h6v8l4 5H5l4-5zM12 16v6M7 3h10"/></svg></button><button class="archive" aria-label="Archive note"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M2 4h20v4H2zM4 8v13h16V8M10 12h4"/></svg></button><button class="expand" aria-label="Toggle focus mode"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M14 3h7v7M21 3l-7 7M3 14v7h7M3 21l7-7"/></svg></button></div></div>
<div class="category"><button class="note-tag"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 3h9l10 10-9 9L3 12zM8 8h.5"/></svg><span></span></button><small class="note-date"></small></div>
</div>
<div id="editor-content"><div id="plain-editor"><textarea id="note-text-editor" aria-label="Note text" placeholder="Start writing…" spellcheck="false"></textarea></div></div>
</div></div>
<div class="foot" id="footer"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 19q6-8 12 0"/></svg> Sample notes · Resets on reload<output></output></div>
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
const app=q('.app'),title=q('.title'),body=q('textarea'),search=q('#search-bar'),results=q('.results');
const filters=[...root.querySelectorAll('[data-filter]')];
const notes=[
{name:'Weekend in Cork',tag:'Travel',date:'Today, 09:42',pin:true,star:true,body:`Take the early train and leave the afternoon free for a walk along the river.

Saturday
☑   Book train tickets
☐   Coffee on MacCurtain Street
☐   Visit the English Market

Sunday
Bring the camera for a morning walk around the marina.`},
{name:'Website ideas',tag:'Projects',date:'Yesterday, 17:25',body:'Standard Notes themes\n\nTry different palettes on the same note. Keep the title, tags and text in place when the colours change.'},
{name:'Reading list',tag:'Personal',date:'14 Dec, 16:10',star:true,body:'Books for the holidays\n\n• The Hobbit\n• The Left Hand of Darkness\n• The Dispossessed'},
{name:'Daily journal',tag:'Personal',date:'13 Dec, 11:04',body:'A quiet morning, a long walk and a fresh roll of film.\n\nRemember to collect the prints on Friday.'},
{name:'Quick thoughts',tag:'',date:'10 Dec',body:'Try a new walking route this weekend.'},
{name:'Meeting notes',tag:'Work',date:'9 Dec, 14:00',body:'Prepare the agenda for Friday.\n\nNext steps\nReview the updated designs\nBook the meeting room'},
{name:'Photo walks',tag:'Ideas',date:'8 Dec, 12:30',body:'Try the harbour at sunrise.\n\nRemember to pack a spare battery.'},
{name:'Summer plans',tag:'Travel',date:'June',arch:true,body:'Bring the small camera.'}];
let active=notes[0],view='Notes',alphabetical=false;
function matches(n,v){if(v==='Archived')return !!n.arch;if(n.arch)return false;return v==='Notes'||v===n.tag||(v==='Starred'&&n.star)||(v==='Untagged'&&!n.tag)}
function draw(){
q('.lineup b').textContent=view;
q('.note-date').textContent=active.date;
filters.forEach(f=>{f.classList.toggle('selected',view===f.dataset.filter);f.setAttribute('aria-pressed',String(view===f.dataset.filter));f.querySelector('small').textContent=notes.filter(n=>matches(n,f.dataset.filter)).length});
const items=notes.filter(n=>matches(n,view)&&(n.name+' '+n.body).toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>Number(!!b.pin)-Number(!!a.pin)||(alphabetical?a.name.localeCompare(b.name):0));
results.replaceChildren();
for(const n of items){
const b=document.createElement('button');b.className='content-list-item border-l-2';b.classList.toggle('selected',n===active);b.setAttribute('aria-pressed',String(n===active));
const icon=q('.lineup>svg').cloneNode(true);
icon.setAttribute('class','note-icon');
b.append(icon);
function row(tag,value,cls) {
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.textContent=value;
  b.append(el);
}
if(n.star)row('i','★','flag');
const heading = document.createElement('b');
if (n.pin) {
  const pin = q('.pin svg').cloneNode(true);
  pin.setAttribute('class','pinned');
  pin.removeAttribute('aria-hidden');
  pin.setAttribute('aria-label','Pinned');
  heading.append(pin);
}
heading.append(n.name || 'Untitled');
b.append(heading);
row('span',n.body||'Empty note');
row('small',n.date);
if(n.tag)row('span','# '+n.tag,'chip');
b.addEventListener("click",()=>openNote(n));results.append(b)}
if(!items.length){const p=document.createElement('p');p.textContent=view==='Files'?'No sample files':'No matching notes';results.append(p)}
q('.pin').setAttribute('aria-pressed',String(!!active.pin));q('.archive').setAttribute('aria-pressed',String(!!active.arch));
q('.archive').setAttribute('aria-label',active.arch?'Restore note':'Archive note');
q('output').textContent=(active.body.match(/\S+/g)||[]).length+' words · '+active.body.length+' characters';
}
function openNote(n){active=n;title.value=n.name;body.value=n.body;q('.category span').textContent=n.tag||'Untagged';app.classList.remove('showlist','showfolders');draw();app.dispatchEvent(new Event('preview-note-opened'))}
function filter(v){view=v;search.value='';app.classList.remove('showfolders');draw()}
filters.forEach(f=>f.onclick=()=>filter(f.dataset.filter));
search.oninput=draw;
q('#tag-search').oninput=e=>{
  const term=e.target.value.trim().toLowerCase();
  for(const f of root.querySelectorAll('.searchable'))f.hidden=!f.dataset.filter.toLowerCase().includes(term);
};
q('.sort').onclick=e=>{
  alphabetical=!alphabetical;
  const label=alphabetical?'Sort by date':'Sort by title';
  e.currentTarget.title=label;
  e.currentTarget.setAttribute('aria-label',label);
  e.currentTarget.setAttribute('aria-pressed',String(alphabetical));
  draw();
};
q('.note-tag').onclick=()=>{
  app.classList.remove('focus');
  q('.expand').setAttribute('aria-pressed','false');
  app.classList.add('showlist');
  filter(active.tag||'Untagged');
};
title.oninput=body.oninput=()=>{active.name=title.value;active.body=body.value;draw()};
q('.pin').onclick=()=>{active.pin=!active.pin;draw()};
q('.archive').onclick=()=>{active.arch=!active.arch;filter(active.arch?'Archived':'Notes')};
q('.add').onclick=()=>{const n={name:'',tag:['Travel','Projects','Personal','Ideas','Work'].includes(view)?view:'',body:'',date:'Now'};notes.unshift(n);filter('Notes');openNote(n);title.focus()};
q('.openfolders').onclick=()=>app.classList.add('showfolders');
q('.closefolders').onclick=()=>app.classList.remove('showfolders');
q('.backlist').addEventListener('click',()=>{app.classList.remove('focus');q('.expand').setAttribute('aria-pressed','false');app.classList.add('showlist')});
q('.expand').onclick=()=>q('.expand').setAttribute('aria-pressed',app.classList.toggle('focus'));
openNote(active);

    setupEditorPicker(app,document);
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

function setupEditorPicker(app, demo) {
  // Swap editors so selectors such as :has(#note-text-editor) only match
  // when the plain text editor is actually in the preview.
  const picker = demo.querySelector(".editor-picker");
  app.querySelector(".editor-name").replaceWith(picker);
  const trigger = picker.querySelector("button");
  trigger.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 5h18M3 10h11M3 15h18M3 20h13"/></svg>';
  trigger.title = 'Plain Text';
  trigger.setAttribute('aria-description','Plain Text');
  const options = demo.getElementById("editor-options");
  const [plainOption, richOption] = options.querySelectorAll("button");
  const plain = demo.getElementById("plain-editor");
  const rich = demo.createElement("div");
  rich.id = "blocks-editor";
  rich.setAttribute("aria-label", "Read-only rich text sample");
  function showMenu(open) {
    options.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
  }
  trigger.addEventListener("click", () => showMenu(options.hidden));
  demo.addEventListener("click", event => {
    if (!picker.contains(event.target)) showMenu(false);
  });
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      showMenu(false);
      trigger.focus();
    }
  });
  function renderBlocks() {
    const text = plain.querySelector("textarea").value;
    rich.replaceChildren();
    for (const [i, part] of text.split(/\n{2,}/).entries()) {
      const [first, ...lines] = part.split("\n");
      const heading = demo.createElement(i && lines.length ? "h2" : "p");
      heading.textContent = first;
      rich.append(heading);
      if (lines.length) {
        const list = demo.createElement("ul");
        for (const line of lines) {
          const item = demo.createElement("li");
          if (/^[☑☐]/.test(line)) {
            item.className = line.startsWith("☑") ? "task done" : "task";
          }
          item.textContent = line.replace(/^[☑☐•]\s*/, "");
          list.append(item);
        }
        rich.append(list);
      }
    }
  }
  function chooseEditor(useRich) {
    if (useRich) renderBlocks();
    demo.getElementById("editor-content").replaceChildren(useRich ? rich : plain);
    trigger.title = useRich ? "Rich text" : "Plain Text";
    trigger.setAttribute("aria-description",trigger.title);
    plainOption.setAttribute("aria-pressed", String(!useRich));
    richOption.setAttribute("aria-pressed", String(useRich));
    showMenu(false);
    trigger.focus();
  }
  plainOption.addEventListener("click", () => chooseEditor(false));
  richOption.addEventListener("click", () => chooseEditor(true));
  app.addEventListener("preview-note-opened", () => {
    if (rich.isConnected) renderBlocks();
  });
}
