(() => {
  const panel = document.querySelector(".builder-support");
  const toggle = panel.querySelector("button");
  const description = panel.querySelector("p");
  const key = "sn-builder-support-minimised";
  function setMinimised(minimised) {
    panel.classList.toggle("minimised", minimised);
    description.hidden = minimised;
    toggle.setAttribute("aria-expanded", String(!minimised));
    toggle.title = minimised ? "Expand support panel" : "Minimise support panel";
    toggle.setAttribute("aria-label", toggle.title);
  }
  let saved = false;
  try { saved = localStorage.getItem(key) === "true"; } catch {}
  setMinimised(saved);
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    setMinimised(!description.hidden);
    try { localStorage.setItem(key, String(description.hidden)); } catch {}
  });
})();
