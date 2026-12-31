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

function byline(item) {
  const author = element("div", "", "author");
  author.append("By ", link(item.creator, "https://github.com/" + item.github));
  if (item.experimental) author.append(" · Experimental");
  return author;
}

function installButton(item, isLayer = false) {
  const button = element("button", item.install ? "Install" : "Preview only", "install");
  button.type = "button";
  if (isLayer && item.install) button.setAttribute("aria-label", "Install " + item.name);
  button.disabled = !item.install;
  if (!item.install) return button;
  button.setAttribute("aria-haspopup", "dialog");
  button.onclick = () => {
    const dialog = element("dialog", "", "install-guide");
    dialog.setAttribute("aria-labelledby", "install-title");
    dialog.innerHTML = `
      <h2 id="install-title"></h2>
      <p>Copy the install link and open the Standard Notes desktop or mobile app. Custom themes can’t be installed in the web app.</p>
      <input readonly aria-label="Install link">
      <ol>
        <li>Go to <strong>Preferences → Plugins → Install Custom Plugin</strong>.</li>
        <li>Paste the link, choose <strong>Install</strong> and check the details before confirming.</li>
        <li>Select the theme under <strong>Quick settings → Appearance</strong>.</li>
      </ol>
      <div role="status"></div>
      <div class="card-actions"><button class="install">Close</button><button class="preview">Copy install link</button></div>`;
    dialog.querySelector("h2").textContent = "Install " + item.name;
    if (isLayer) {
      dialog.querySelector("li:last-child").textContent =
        "In Quick settings → Appearance, switch this layer on alongside your theme.";
    }
    const field = dialog.querySelector("input");
    field.value = item.install;
    field.onclick = () => field.select();
    dialog.querySelector(".install").onclick = () => dialog.close();
    const copy = dialog.querySelector(".preview");
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(item.install);
        copy.textContent = "Link copied";
      } catch {
        field.focus();
        field.select();
        dialog.querySelector('[role="status"]').textContent = "Copy the selected link manually.";
      }
    };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    copy.focus();
  };
  return button;
}
