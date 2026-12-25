const cards = document.querySelector("#cards");
const filters = document.querySelectorAll("[data-filter]");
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

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(text, url, className) {
  const node = element("a", text, className);
  node.href = url;
  return node;
}

function card(item) {
  const article = element("article");
  article.dataset.kind = item.appearance;
  const previewURL = "index.html?theme=" + item.id;
  const preview = link("", previewURL, "thumbnail");
  preview.setAttribute("aria-label", "Preview " + item.name + " in the builder");
  const frame = element("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.tabIndex = -1;
  frame.title = item.name + " sample";
  frame.setAttribute("aria-hidden", "true");
  frame.addEventListener("load", async () => {
    try {
      const css = await themeCSS(item);
      const sheet = frame.contentDocument.createElement("style");
      sheet.textContent = css;
      frame.contentDocument.head.append(sheet);
      frame.classList.add("ready");
    } catch { preview.textContent = "Preview unavailable"; }
  }, {once:true});
  frame.srcdoc = thumbnail;
  preview.append(frame);
  const title = element("div", "", "theme-title");
  title.append(element("h2", item.name), element("span", item.appearance, "badge"));
  const author = element("div", "", "author");
  author.append("By ", link(item.creator, "https://github.com/" + item.github));
  if (item.experimental) author.append(" · Experimental");
  const actions = element("div", "", "card-actions");
  const download = link("Download CSS", "themes/" + item.id + ".css", "download");
  download.download = item.id + ".css";
  actions.append(link("Preview", previewURL, "preview"), download);
  const meta = element("div", "", "meta");
  meta.append(link("Source ↗", item.source), element("span", item.licence));
  const manual = element("input");
  manual.readOnly = true;
  manual.hidden = true;
  manual.setAttribute("aria-label", "Install link for " + item.name);
  if (item.install) {
    const copy = element("button", "Copy install link");
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(item.install);
        copy.textContent = "Link copied";
        setTimeout(() => { copy.textContent = "Copy install link"; }, 2200);
      } catch {
        manual.value = item.install;
        manual.hidden = false;
        manual.select();
      }
    };
    meta.append(copy);
  }
  article.append(preview, title, author, element("p", item.description), actions, meta, manual);
  return article;
}

function show(kind) {
  let n = 0;
  for (const button of filters) button.setAttribute("aria-pressed", String(button.dataset.filter === kind));
  for (const item of cards.children) {
    item.hidden = kind !== "all" && item.dataset.kind !== kind;
    if (!item.hidden) n++;
  }
  count.textContent = n === 1 ? "1 theme" : n + " themes";
}
catalogue().then(entries => {
  cards.append(...entries.map(card));
  for (const button of filters) button.onclick = () => show(button.dataset.filter);
  show("all");
}).catch(() => {
  count.textContent = "Themes unavailable";
  document.getElementById("feedback").textContent = "The theme list could not load. Please refresh the page.";
});
