document.querySelector('.submit').onclick=()=>document.getElementById('submit-options').showModal();
const cards = document.querySelector("#cards");
const filters = document.querySelectorAll("[data-filter]");
const themeSearch = document.getElementById("theme-search");
const count = document.querySelector("#count");

// Use the original stylesheet inside a separate document, just as the editor does.
// No theme text is interpolated into HTML. Remote resources are disabled.
const thumbnail = `<!doctype html><html lang="en"><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
<style>
@layer sample {
*{box-sizing:border-box}
body{margin:0;overflow:hidden;font:12px/1.45 system-ui,sans-serif;
 --bg:var(--sn-stylekit-background-color,#191d2c);--fg:var(--sn-stylekit-foreground-color,#fff);
 --side:var(--sn-stylekit-secondary-background-color,var(--bg));--line:var(--sn-stylekit-border-color,#8884);
 --accent:var(--sn-stylekit-info-color,var(--fg));
 --selected:var(--sn-stylekit-contrast-background-color,var(--side));color:var(--fg);background:var(--bg)}
#app-group-root{display:grid;grid-template-columns:24% 30% 46%;height:100vh}
aside,section{border-right:1px solid var(--line);min-width:0}
aside{background:var(--side);padding:14px 7px;color:var(--sn-stylekit-secondary-foreground-color,var(--fg))}
aside b,aside span{display:block;padding:4px 6px;border-radius:4px;white-space:nowrap}
aside b{background:var(--navigation-item-selected-background-color,var(--selected));color:var(--accent)}
small{font-size:10px;opacity:.72}
aside small{display:block;margin:14px 6px 4px}
header{padding:14px 10px 9px;font-weight:650}
header i{float:right;background:var(--accent);color:var(--sn-stylekit-info-contrast-color,var(--bg));font: bold 14px/16px system-ui;width:16px;border-radius:4px;text-align:center}
section div{padding:9px 8px;border-top:1px solid var(--line);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
section small{display:block;overflow:hidden;text-overflow:ellipsis}
section .selected{background:var(--selected);border-left:3px solid var(--accent);padding-left:5px}
article{background:var(--sn-stylekit-editor-background-color,var(--bg));padding:15px 12px;color:var(--sn-stylekit-editor-foreground-color,var(--fg))}
h3{font-size:16px;line-height:1.2;margin:6px 0 5px;color:var(--fg)}
em{color:var(--accent);font-style:normal;font-size:11px}
p{margin:12px 0}
@media(max-width:355px){body{font-size:10px}aside{padding-inline:2px}article{padding-inline:8px}h3{font-size:14px}}
}
</style></head>
<body><div id="app-group-root">
<aside id="navigation"><b class="tag selected">▤ &nbsp;Notes</b><span>☆ &nbsp;Pinned</span><span>▱ &nbsp;Archive</span><small>TAGS</small><span># &nbsp;Travel</span><span># &nbsp;Ideas</span></aside>
<section id="items-column"><header id="items-title-bar">Notes <i>+</i></header>
<div id="notes-scrollable" style="padding:0;border:0"><div class="content-list-item selected">Weekend trip<small>Take the early train</small></div>
<div>Reading list<small>Books for winter</small></div><div>Daily journal<small>A walk by the river</small></div></div></section>
<article id="editor-column"><h3 id="note-title-editor">Weekend trip</h3><em># Travel</em>
<p>Take the early train to Cork on Saturday.</p><div>☑ &nbsp;Book tickets<br>☐ &nbsp;Pack the camera<br>☐ &nbsp;Visit the market</div></article>
</div></body></html>`;

function card(item) {
  const article = element("article");
  const other = alternate(item);
  article.dataset.kind = other ? "both" : item.appearance;
  const previewURL = "preview/" + item.id + "/";
  const preview = link("", previewURL, "thumbnail");
  preview.setAttribute("aria-label", "Preview " + item.name);
  const frame = element("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.tabIndex = -1;
  frame.title = item.name + " sample";
  frame.setAttribute("aria-hidden", "true");
  let variant, sheet, request = 0;
  async function paint() {
    const current = ++request;
    frame.classList.remove("ready");
    try {
      const css = await themeCSS(item, variant);
      if (request !== current) return;
      sheet.textContent = css;
      frame.classList.add("ready");
      preview.querySelector(".sample-error")?.remove();
    } catch {
      if (request === current && !preview.querySelector(".sample-error"))
        preview.append(element("span", "Preview unavailable", "sample-error"));
    }
  }
  frame.addEventListener("load", () => {
    sheet = frame.contentDocument.createElement("style");
    frame.contentDocument.head.append(sheet);
    paint();
  });
  frame.srcdoc = thumbnail;
  preview.append(frame);
  const title = element("div", "", "theme-title");
  const heading = element("h2");
  heading.append(link(item.name, previewURL));
  title.append(heading, element("span", other ? "Light + Dark" : item.appearance, "badge"));
  const actions = element("div", "", "card-actions");
  const open = link("Preview", previewURL, "preview");
  let install = appearanceInstall(item);
  actions.append(open, install);
  if (other) article.showAppearance = kind => {
    const next = kind === other.appearance ? other : undefined;
    if (next === variant) return;
    variant = next;
    const url = variant ? previewURL + "?appearance=" + variant.appearance : previewURL;
    for (const anchor of [preview, heading.firstChild, open]) anchor.setAttribute("href", url);
    const replacement = appearanceInstall(item, variant);
    install.replaceWith(replacement);
    install = replacement;
    if (sheet) paint();
  };
  const meta = element("div", "", "meta");
  meta.append(link("Source ↗", item.source), element("span", item.licence));
  const description = element("p");
  for (const {text, href} of descriptionParts(item.description)) {
    if (!href) { description.append(text); continue; }
    const anchor = link(text, href, "description-link");
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    description.append(anchor);
  }
  article.append(preview, title, byline(item), description, actions, meta);
  return article;
}

function show(kind) {
  const query = themeSearch.value.trim().toLowerCase();
  let n = 0;
  for (const button of filters) button.setAttribute("aria-pressed", String(button.dataset.filter === kind));
  for (const item of cards.children) {
    const matches = !query || item.querySelector("h2").textContent.toLowerCase().includes(query)
      || item.querySelector(".author a").textContent.toLowerCase().includes(query);
    item.hidden = !matches || (kind !== "all" && item.dataset.kind !== "both" && item.dataset.kind !== kind);
    if (!item.hidden) item.showAppearance?.(kind);
    if (!item.hidden) n++;
  }
  count.textContent = !n && query ? "No matches" : n === 1 ? "1 theme" : n + " themes";
}
catalogue().then(entries => {
  // Listing-only cards are rendered locally at build time. Keep their position
  // among the hosted themes, without creating a thumbnail or fetching CSS.
  const listingNodes=new Map();
  const initial=[...cards.children].reverse();
  for (const [position,node] of initial.entries()) {
    const id=node.dataset.listing;
    if (!id) continue;
    listingNodes.set(id,node);
    entries.splice(position,0,{id,name:node.querySelector('h2').textContent});
  }
  const mobileOrder = document.getElementById("mobile-order");
  const orders = document.querySelectorAll("[data-order]");
  const alphabet = new Intl.Collator("en-GB", {sensitivity:"base", numeric:true});
  const settingsKey = "sn-directory-settings";
  const placeKey = "sn-directory-return";
  let saved, place;
  try { saved = JSON.parse(localStorage.getItem(settingsKey)); } catch {}
  try {
    const last = JSON.parse(sessionStorage.getItem(placeKey));
    sessionStorage.removeItem(placeKey);
    const fromPreview = document.referrer.startsWith(new URL("preview/",document.baseURI).href);
    if (fromPreview || performance.getEntriesByType("navigation")[0]?.type === "back_forward") place = last;
  } catch {}
  if (place?.query) themeSearch.value = place.query;
  let kind = ["dark","light"].includes(saved?.kind) ? saved.kind : "all";
  let preferred = ["alpha","votes"].includes(saved?.order) ? saved.order : "latest";
  const listing = location.hash.startsWith("#listing-") && document.getElementById(location.hash.slice(1));
  if (listing && !place && listing.dataset.kind !== kind) kind = "all";
  function remember() {
    try { localStorage.setItem(settingsKey, JSON.stringify({kind,order:preferred})); } catch {}
  }
  let activeOrder;
  const nodes = new Map();
  let votes = {};
  function sort(order, refresh = false) {
    if (!refresh && activeOrder === order) return;
    activeOrder = order;
    mobileOrder.value = order;
    // Submissions are appended to the catalogue. Keep that order intact.
    const list = [...entries];
    if (order === "alpha") list.sort((a,b) => alphabet.compare(a.name,b.name));
    else {
      list.reverse();
      if (order === "votes") list.sort((a,b) => (votes[b.id]?.total ?? -1) - (votes[a.id]?.total ?? -1));
    }
    for (const button of orders) button.setAttribute("aria-pressed", String(button.dataset.order === order));
    // Moving an iframe with insertBefore would reload its sample document.
    if (nodes.size && cards.moveBefore) {
      for (const item of list) cards.moveBefore(nodes.get(item.id), null);
    } else {
      cards.replaceChildren(...list.map(item => {
        const node = nodes.get(item.id) || listingNodes.get(item.id) || card(item);
        nodes.set(item.id, node);
        return node;
      }));
    }
    show(kind);
  }
  themeSearch.oninput = () => {
    place = null;
    show(kind);
  };
  for (const button of filters) button.onclick = () => {
    place = null;
    kind = button.dataset.filter;
    show(kind);
    remember();
  };
  function chooseOrder(order) {
    place = null;
    preferred = order;
    sort(preferred);
    remember();
  }
  mobileOrder.onchange = () => chooseOrder(mobileOrder.value);
  for (const button of orders) button.onclick = () => chooseOrder(button.dataset.order);
  cards.addEventListener("click", event => {
    const link = event.target.closest('a[href^="preview/"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const id = link.getAttribute("href").split("/")[1];
    const top = nodes.get(id).getBoundingClientRect().top;
    try { sessionStorage.setItem(placeKey, JSON.stringify({id,top,query:themeSearch.value})); } catch {}
  });
  function restore() {
    const node = nodes.get(place?.id);
    if (node && !node.hidden && Number.isFinite(place.top)) {
      window.scrollBy({top:node.getBoundingClientRect().top - place.top,behavior:"instant"});
    } else if (listing) listing.scrollIntoView();
  }
  // Vote buttons and web fonts can change the height of earlier rows.
  const cancelRestore = () => { place = null; loading = false; };
  for (const type of ["wheel","touchstart","pointerdown","keydown"]) {
    window.addEventListener(type,cancelRestore,{once:true,passive:true});
  }
  sort(preferred === "votes" ? "latest" : preferred);
  let loading = true;
  const initialRestore = () => {
    if (loading && (place || listing)) restore();
  };
  initialRestore();
  document.fonts.ready.then(initialRestore);
  if (typeof enableVoting === "function") {
    enableVoting(entries.map(entry => ({entry,node:nodes.get(entry.id)})), states => {
      votes = states;
      mobileOrder.querySelector('[value="votes"]').disabled = false;
      document.querySelector('[data-order="votes"]').hidden = false;
      if (preferred === "votes") sort("votes",true);
      if (loading) {
        initialRestore();
        document.fonts.ready.then(() => { initialRestore(); loading = false; });
      }
    });
  }
}).catch(() => {
  if (cards.children.length) {
    themeSearch.oninput = () => show("all");
    if (themeSearch.value) show("all");
    else count.textContent = "Offline list";
  } else {
    themeSearch.disabled = true;
    count.textContent = "Themes unavailable";
  }
  document.getElementById("feedback").textContent = "Live samples, appearance filters and sorting could not load. Please refresh the page.";
});
