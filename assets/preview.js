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
    document.title = item.name + " · SN Themes";
    details.replaceChildren(element("h1", item.name), byline(item));
    document.querySelector(".card-actions").append(installButton(item));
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
      doc.querySelector(".editor-picker").remove();
      frame.hidden = false;
    });
  } catch {
    details.textContent = "Preview unavailable. Refresh the page or choose another theme.";
  }
}
showPreview();
