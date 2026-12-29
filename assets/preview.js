async function showPreview() {
  const details = document.getElementById("details");
  try {
    const id = document.body.dataset.preview || new URLSearchParams(location.search).get("theme");
    const item = (await catalogue()).find(entry => entry.id === id);
    if (!item) {
      details.textContent = "Theme not found. Choose another theme in the Theme Directory.";
      return;
    }
    const other = alternate(item);
    const initial = other && new URLSearchParams(location.search).get("appearance") === other.appearance ? other : undefined;
    if (!document.body.dataset.preview) {
      const url = new URL("preview/" + item.id + "/", document.baseURI);
      if (initial) url.searchParams.set("appearance", initial.appearance);
      if (location.protocol !== "file:") return location.replace(url.href + location.hash);
    }
    if (!details.querySelector("h1")) details.replaceChildren(element("h1", item.name), byline(item));
    const effects = item.layers?.some(layer => !layer.appearance);
    const actions = document.querySelector("header .card-actions");
    function update(version) {
      const install = appearanceInstall(item, version);
      if (!other && effects && item.install) install.setAttribute("aria-label", "Install theme");
      actions.replaceChildren(install);
      if (other) showPalette(version?.appearance || item.appearance);
    }
    update(initial);
    setupPreviewControls();
    const css = await themeCSS(item, initial);
    const frame = document.querySelector("iframe");
    frame.title = item.name + " preview";
    mountSample(frame, app => {
      const doc = app.ownerDocument;
      const style = doc.createElement("style");
      style.textContent = css;
      doc.head.append(style);
      app.querySelectorAll(".title, textarea").forEach(field => field.readOnly = true);
      app.querySelectorAll(".add, .pin, .archive").forEach(button => button.style.display = "none");
      frame.hidden = false;
      if (other) setupAppearance(item, initial, style, update);
      if (effects) showLayers(item, frame, app, document.getElementById("below"));
    });
  } catch {
    details.append(element("span", "Preview unavailable. Refresh the page or choose another theme."));
  }
}
showPreview();

function setupAppearance(item, initial, style, update) {
  const group = element("div", "", "device appearance");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Theme appearance");
  const status = element("span", "", "appearance-status");
  status.setAttribute("role", "status");
  const current = () => initial?.appearance || item.appearance;
  const controls = document.querySelector(".controls");
  controls.prepend(group);
  controls.after(status);
  let request = 0;
  for (const mode of ["light", "dark"]) {
    const button = element("button", mode === "light" ? "Light" : "Dark");
    button.dataset.appearance = mode;
    button.setAttribute("aria-pressed", String(current() === mode));
    group.append(button);
    button.onclick = async () => {
      const token = ++request;
      status.textContent = "";
      if (current() === mode) return;
      const version = mode === item.appearance ? undefined : alternate(item);
      status.textContent = "Loading…";
      try {
        const css = await themeCSS(item, version);
        if (token !== request) return;
        // Replace only the base sheet, leaving the sample and effect styles intact.
        style.textContent = css;
        initial = version;
        update(version);
        for (const option of group.children) option.setAttribute("aria-pressed", String(option === button));
        const url = new URL(location.href);
        if (version) url.searchParams.set("appearance", mode);
        else url.searchParams.delete("appearance");
        history.replaceState(history.state, "", url);
        status.textContent = "";
      } catch {
        if (token === request) status.textContent = "Couldn’t load this appearance. Try again.";
      }
    };
  }
}

function showPalette(mode) {
  const info = document.querySelector(".theme-info");
  if (!info?.dataset.palettes) return;
  const chips = info.querySelector(".chips"), mini = info.querySelector(".miniPalette");
  chips.replaceChildren();
  mini.replaceChildren();
  info.querySelector(".badge").textContent = mode === "dark" ? "Dark" : "Light";
  document.getElementById("copied").textContent = "";
  for (const {label, value} of JSON.parse(info.dataset.palettes)[mode]) {
    const dot = element("i"), button = element("button"), text = element("span");
    dot.setAttribute("aria-hidden", "true");
    dot.style.background = value;
    mini.append(dot.cloneNode());
    button.dataset.hex = value;
    button.title = "Copy " + label + " colour";
    text.append(element("small", label), value);
    button.append(dot, text);
    chips.append(button);
  }
}

function showLayers(item, frame, app, panel) {
  const doc = app.ownerDocument;
  const section = element("section", "", "layer-bar");
  section.setAttribute("aria-label", "Optional layers");
  const intro = element("div", "", "layer-intro");
  intro.append(element("h2", "Optional layers"), element("p", "Preview any combination. Install each layer separately."));
  section.append(intro);
  for (const layer of item.layers) {
    if (layer.appearance) continue;
    const row = element("div", "", "layer-row");
    const toggle = element("button", layer.name, "layer-toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-pressed", "false");
    const status = element("span", "", "layer-status");
    status.setAttribute("role", "status");
    const install = installButton(layer, true);
    if (!layer.install) install.setAttribute("aria-label", layer.name + " is preview only");
    row.append(toggle, install, status);
    section.append(row);
    // Reserve order so loading times and click order never change the cascade.
    const style = doc.createElement("style");
    doc.head.append(style);
    let enabled = false, pending;
    toggle.onclick = async () => {
      enabled = !enabled;
      toggle.setAttribute("aria-pressed", String(enabled));
      status.textContent = "";
      if (!enabled) {
        style.textContent = "";
        return;
      }
      if (!pending) pending = themeCSS(item, layer);
      const request = pending;
      try {
        status.textContent = "Loading…";
        const css = await request;
        if (!enabled || request !== pending) return;
        style.textContent = css;
        if (layer.target === "list" && frame.clientWidth <= 510) {
          app.classList.remove("focus", "showfolders");
          app.classList.add("showlist");
          app.querySelector(".expand")?.setAttribute("aria-pressed", "false");
        }
        status.textContent = "";
      } catch {
        if (request !== pending) return;
        pending = null;
        if (!enabled) return;
        enabled = false;
        toggle.setAttribute("aria-pressed", "false");
        status.textContent = "Couldn’t load this layer. Try again.";
      }
    };
  }
  panel.prepend(section);
}

// Resize the same sandbox so the selected note and layer state survive view changes.
function setupPreviewControls() {
  document.querySelector('.chips')?.addEventListener('click', async event => {
   const button = event.target.closest('[data-hex]');
   if (!button) return;
   const hex=button.dataset.hex, status=document.getElementById('copied');
   try{await navigator.clipboard.writeText(hex);status.textContent='Copied '+hex}
   catch{status.textContent=hex;const range=document.createRange();range.selectNodeContents(status);const selection=getSelection();selection.removeAllRanges();selection.addRange(range)}
  });
  const byId=id=>document.getElementById(id), container=byId('viewer'), box=byId('canvas'), view=box.querySelector('iframe'), full=byId('full');
  const compact=matchMedia('(max-width:620px)');
  let phone=compact.matches;
  let chosen=false;
  compact.onchange=()=>{if(!chosen){phone=compact.matches;layout()}};
  const info=document.querySelector('.theme-info');
  // Returning from browser history can restore an expanded panel.
  if (info) window.addEventListener('pageshow', event => { if (event.persisted) info.open = false; });
  function layout(){
   box.classList.toggle('phone',phone);
   byId('desktop').setAttribute('aria-pressed',!phone);
   byId('mobile').setAttribute('aria-pressed',phone);
   const w=box.clientWidth;
   if(!phone && w>0 && w<950){
    const scale=w/1000;
    view.style.cssText='width:1000px;height:'+Math.round(box.clientHeight/scale)+'px;transform:scale('+scale+');transform-origin:center';
   }else view.style.cssText='';
  }
  byId('desktop').onclick=()=>{chosen=true;phone=false;layout()};
  byId('mobile').onclick=()=>{chosen=true;phone=true;layout()};
  new ResizeObserver(layout).observe(box);layout();
  function expand(on){
   container.classList.toggle('wide',on);
   full.setAttribute('aria-pressed',String(on));
   full.title=on?'Exit full screen':'Full screen';
   full.setAttribute('aria-label',full.title);
   full.querySelector('path').setAttribute('d',on?'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5':'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5');
   byId('below').inert=on;document.querySelector('footer').inert=on;
  }
  full.onclick=async()=>{
   if(container.classList.contains('wide')){
    try{if(document.fullscreenElement)await document.exitFullscreen()}finally{expand(false)} return;
   }
   expand(true);
   try{await container.requestFullscreen()}catch{}
  };
  document.addEventListener('fullscreenchange',()=>expand(Boolean(document.fullscreenElement)));
  function escapePreview(e){if(e.key==='Escape'&&!document.fullscreenElement&&!document.querySelector('dialog[open]'))expand(false)}
  document.addEventListener('keydown',escapePreview);
  view.addEventListener('load',()=>view.contentDocument?.addEventListener('keydown',escapePreview));
}
