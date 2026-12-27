async function showPreview() {
  const details = document.getElementById("details");
  try {
    const id = document.body.dataset.preview || new URLSearchParams(location.search).get("theme");
    const item = (await catalogue()).find(entry => entry.id === id);
    if (!item) {
      details.textContent = "Theme not found. Choose another theme on Spotlight.";
      return;
    }
    if (!document.body.dataset.preview) {
      const url = new URL("preview/" + item.id + "/", document.baseURI);
      if (location.protocol !== "file:") return location.replace(url.href + location.hash);
    }
    if (!details.querySelector("h1")) details.replaceChildren(element("h1", item.name), byline(item));
    const baseInstall = installButton(item);
    if (item.layers?.length && item.install) baseInstall.textContent = "Install theme";
    document.querySelector(".card-actions").append(baseInstall);
    const css = await themeCSS(item);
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
      if (item.layers?.length) showLayers(item, frame, app);
    });
  } catch {
    details.append(element("span", "Preview unavailable. Refresh the page or choose another theme."));
  }
}
showPreview();

function showLayers(item, frame, app) {
  const doc = app.ownerDocument;
  const section = element("section", "", "layer-bar");
  section.setAttribute("aria-label", "Optional layers");
  const intro = element("div", "", "layer-intro");
  intro.append(element("h2", "Optional layers"), element("p", "Preview any combination. Install each layer separately."));
  section.append(intro);
  for (const layer of item.layers) {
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
  frame.before(section);
}
