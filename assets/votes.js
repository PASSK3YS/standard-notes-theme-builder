function enableVoting(rows, update) {
  const local = ["localhost","127.0.0.1"].includes(location.hostname);
  if (local ? !["8000","8080"].includes(location.port) : location.origin !== "https://snthemes.colfer.net") return;
  const api = local ? "http://127.0.0.1:8787/votes" : document.querySelector('meta[name="votes-api"]').content;
  if (!api) return;
  let busy = false;
  const key = "sn-themes-voter";
  const feedback = document.getElementById("feedback");
  let noticeTimer;
  function notice(message) {
    clearTimeout(noticeTimer);
    feedback.textContent = message;
    noticeTimer = setTimeout(() => { feedback.textContent = ""; }, 6000);
  }
  let token;
  try { token = localStorage.getItem(key); } catch {}
  async function request(method = "GET", path = "") {
    const headers = token ? {"X-Voter":token} : {};
    const response = await fetch(api + path, {
      method, headers,
      credentials:"omit", referrerPolicy:"no-referrer", signal:AbortSignal.timeout(8000)
    });
    if (response.status === 429) throw Error("limit");
    if (!response.ok) throw Error("Voting unavailable");
    const data = await response.json();
    if (!rows.some(({entry}) => valid(data?.[entry.id]))) throw Error("No totals");
    return data;
  }
  function valid(state) {
    return Number.isSafeInteger(state?.total) && state.total >= 0 && typeof state.voted === "boolean";
  }
  function render(button, entry, state) {
    button.setAttribute("aria-pressed", String(state.voted));
    button.lastElementChild.textContent = state.total;
    button.title = (state.voted ? "Remove upvote for " : "Upvote ") + entry.name;
    button.setAttribute("aria-label", "Upvote " + entry.name + ", " + state.total + " total");
  }
  function mount(states) {
    rows.forEach(row => {
      const {entry,node} = row;
      const button = element("button", "", "upvote");
      button.type = "button";
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 14 7-7 7 7"/></svg>Upvote <span></span>';
      row.button = button;
      button.hidden = true;
      button.onclick = async () => {
        if (busy) return;
        const remove = button.getAttribute("aria-pressed") === "true";
        busy = button.disabled = true;
        feedback.textContent = "";
        try {
          token = localStorage.getItem(key) || crypto.randomUUID();
          localStorage.setItem(key, token);
        } catch {
          notice("Allow site storage to vote and undo votes in this browser.");
          busy = button.disabled = false;
          return;
        }
        try {
          const result = await request(remove ? "DELETE" : "PUT", "/" + entry.id);
          if (!valid(result[entry.id])) throw Error("Missing theme");
          refresh(result);
          if (!remove && !result[entry.id].voted) {
            notice("An upvote has already been recorded for " + entry.name + ".");
          }
        } catch (error) {
          notice(error.message === "limit" ? "Too many votes. Try again in a minute." : "Couldn’t confirm your vote for " + entry.name + ". Please try again.");
        } finally { busy = button.disabled = false; }
      };
      node.querySelector(".meta").append(button);
    });
    refresh(states);
  }
  function refresh(states) {
    for (const row of rows) {
      row.button.hidden = !valid(states[row.entry.id]);
      if (row.button.hidden) continue;
      render(row.button, row.entry, states[row.entry.id]);
    }
    update(states);
  }
  request().then(mount).catch(() => {
    notice("Upvotes are temporarily unavailable.");
  });
}
