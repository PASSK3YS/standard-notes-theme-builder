// Only edit keys owned by this feature. Never clear the site's shared storage.
function themeShelf(browser, parse, scope = "sn-builder-v3:") {
  const draft = scope + "draft", disabled = scope + "off", copies = scope + "copy:";
  const legacy = "sn-builder-v2:draft";
  const local = () => browser.localStorage;
  const decode = raw => parse(raw, true);
  function keys() {
    const store = local(), names = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key?.startsWith(copies)) names.push(key);
    }
    return names;
  }
  function removeLegacy() {
    try { browser.sessionStorage.removeItem(legacy); } catch {}
  }
  function enabled() { return !local().getItem(disabled); }
  function restore() {
    if (!enabled()) { removeLegacy(); return; }
    const raw = local().getItem(draft);
    if (raw) { removeLegacy(); return decode(raw); }
    let old;
    try { old = browser.sessionStorage.getItem(legacy); } catch {}
    if (old) {
      const state = decode(old);
      try { write(state); removeLegacy(); } catch { /* Preserve the tab's previous draft. */ }
      return state;
    }
  }
  function write(state) {
    if (!enabled()) return false;
    local().setItem(draft, JSON.stringify(state));
    return true;
  }
  function toggle(on, state) {
    if (on) {
      local().removeItem(disabled);
      return write(state);
    }
    local().removeItem(draft);
    removeLegacy();
    local().setItem(disabled, "1");
    return false;
  }
  function list() {
    return keys().map(key => {
      try {
        const item = JSON.parse(local().getItem(key));
        if (!Number.isFinite(item.time)) throw Error();
        return {key, time:item.time, state:decode(JSON.stringify(item.state))};
      } catch { return {key,time:0}; }
    }).sort((a,b)=>b.time-a.time);
  }
  function save(state, name) {
    const clean = name.trim();
    if (!clean || clean.length>64) throw Error();
    const key = copies + Array.from(browser.crypto.getRandomValues(new Uint32Array(4))).join("-");
    local().setItem(key, JSON.stringify({time:Date.now(),state:{...state,name:clean}}));
  }
  function remove(key) {
    if (!key.startsWith(copies)) throw Error();
    local().removeItem(key);
  }
  function clear() {
    keys().forEach(remove);
    local().removeItem(draft);
    removeLegacy();
  }
  return {list,save,remove,clear,enabled,restore,write,toggle,
    count:()=>keys().length, hasDraft:()=>local().getItem(draft)!==null,
    draftKey:draft, scope};
}

function setupSavedThemes(el, parse, current, open, valid) {
  const shelf=themeShelf(window,parse);
  const auto=el("auto-save"), panel=el("saved-themes"), form=el("save-copy-form");
  const note=el("shelf-note"), list=el("saved-list"), name=el("copy-name");
  const status=el("save-status"), count=el("saved-count");
  const feedback=el("save-feedback");
  const clock=new Intl.DateTimeFormat(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit"});
  let conflict=false, dismiss;
  function flash(text, error=false) {
    clearTimeout(dismiss);
    if (feedback.textContent!==text) feedback.textContent=text;
    feedback.classList.toggle("problem",error);
    feedback.hidden=false;
    dismiss=setTimeout(()=>{ feedback.hidden=true; }, error ? 4500 : 1800);
  }
  function saved() {
    const time=clock.format(new Date());
    say("Draft saved at "+time);
    flash("✓ Draft saved");
  }
  function incomplete() {
    if (!auto.checked || conflict) return;
    say("Incomplete colour · Not saved",true);
  }
  function say(text, error=false) {
    feedback.hidden=true;
    if (status.textContent===text) return;
    status.textContent=text;
    status.classList.toggle("problem",error);
    el("draft-info").textContent=text+" Export project for a backup.";
  }
  function failed() {
    say("Couldn’t save. Export your project.",true);
    flash("Couldn’t save. Export your project.",true);
    note.textContent="Browser storage is full or unavailable. Export your project to keep a copy.";
  }
  function refresh() {
    const n=shelf.count();
    count.textContent=n;
    el("clear-saved").disabled=!n && !shelf.hasDraft();
    if (!panel.open) return;
    list.replaceChildren();
    if (!n) {
      const empty=document.createElement("li");
      empty.className="shelf-empty";
      empty.textContent="No saved copies yet. Save your current design above.";
      list.append(empty);
    }
    for (const {key,state,time} of shelf.list()) {
      const row=document.createElement("li"), info=document.createElement("div");
      const title=document.createElement("strong"), date=document.createElement("small");
      title.textContent=state?.name || "Unreadable theme";
      date.textContent=state?new Date(time).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"Cannot open this copy";
      info.append(title,date);
      if(state) {
        const swatches=document.createElement("div");
        swatches.className="saved-palette";
        swatches.setAttribute("aria-hidden","true");
        for (const field of ["bg","side","tone","fg","success"]) {
          const chip=document.createElement("i");
          chip.style.backgroundColor=state[field];
          swatches.append(chip);
        }
        info.append(swatches);
      }
      const load=document.createElement("button"), del=document.createElement("button");
      load.type=del.type="button";
      load.textContent="Open";
      load.disabled=!state;
      del.textContent="Delete";
      del.className="remove-copy";
      for(const b of [load,del]) b.setAttribute("aria-label",b.textContent+" "+title.textContent);
      load.onclick=()=>{
        panel.close();
        open(state);
        el("studio-message").textContent="Opened a copy. Undo restores your previous design.";
      };
      del.onclick=()=>confirmAction("Delete “"+title.textContent+"”?",
        "Only this saved copy will be removed. Your working draft stays in the editor.",()=>{
          shelf.remove(key);
          note.textContent="Saved copy deleted.";
          refresh();
          el("close-saved").focus();
        });
      row.append(info,load,del);
      list.append(row);
    }
  }
  const confirm=el("saved-confirm");
  function confirmAction(title,description,action) {
    el("confirm-title").textContent=title;
    el("confirm-description").textContent=description;
    el("confirm-delete").onclick=()=>{
      confirm.close();
      try { action(); } catch { failed(); }
    };
    confirm.showModal();
  }
  el("cancel-delete").onclick=()=>confirm.close();
  el("clear-saved").onclick=()=>confirmAction("Clear all saved themes?",
    "This deletes every saved copy and the auto-saved draft in this browser. Your design stays open. Auto-save will resume on your next edit if enabled.",()=>{
      shelf.clear();
      conflict=false;
      say("Browser saves cleared");
      note.textContent="All copies and the draft were deleted.";
      refresh();
    });
  el("show-saved").onclick=()=>{
    note.textContent="";
    name.value=current().name;
    panel.showModal();
    try { refresh(); } catch { failed(); }
  };
  el("close-saved").onclick=()=>panel.close();
  form.onsubmit=e=>{
    e.preventDefault();
    if (!name.value.trim()) { note.textContent="Enter a theme name."; name.focus(); return; }
    if (!valid()) {note.textContent="Check the colour values before saving."; return;}
    try {
      shelf.save(current(),name.value);
      refresh();
      note.textContent="Saved a copy on this device.";
      name.select();
    } catch { failed(); }
  };
  function changed() {
    if(conflict) {
      flash("Auto-save paused. Another tab changed the draft.",true);
      return;
    }
    try {
      auto.checked=shelf.write(current());
      if (auto.checked) saved();
      else say("Auto-save off · Unsaved edits");
    } catch { failed(); }
  }
  auto.onchange=()=>{
    try {
      conflict=false;
      shelf.toggle(auto.checked,current());
      if (auto.checked) saved();
      else say("Auto-save off · Draft removed");
      refresh();
    } catch {
      try { auto.checked=shelf.enabled(); } catch { auto.checked=false; }
      failed();
    }
  };
  window.addEventListener("storage",e=>{
    if(e.key!==null && !e.key.startsWith(shelf.scope)) return;
    try {
      auto.checked=shelf.enabled();
      if (!auto.checked || e.key===null || e.key===shelf.draftKey || e.key===shelf.scope+"off") {
        conflict=auto.checked;
        say(conflict?"Auto-save paused. Draft changed in another tab. Save a copy or reload.":"Auto-save off",conflict);
        if (conflict) flash("Auto-save paused. Check the other tab.",true);
      }
      refresh();
    } catch { failed(); }
  });
  function restore() {
    auto.checked=false;
    try {
      auto.checked=shelf.enabled();
      const saved=shelf.restore();
      refresh();
      if (saved) say(shelf.hasDraft()?"Draft restored on this device":"Tab draft restored. Export a backup.");
      else say(auto.checked?"Edits save in this browser":"Auto-save off");
      return saved;
    } catch {
      say("Draft unavailable. Export a backup.",true);
      try { refresh(); } catch { count.textContent="–"; }
    }
  }
  return {restore,changed,incomplete};
}
if(typeof module!=="undefined") module.exports=themeShelf;
