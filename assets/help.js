const search = document.querySelector("#search");
const input = search.querySelector("input");
const statusLine = document.querySelector("main [role=status]");
const topics = [...document.querySelectorAll("main section")].map(section => ({
  section,
  questions: [...section.querySelectorAll("details")].map(item => ({
    item,
    text: (section.querySelector("h2").textContent + " " + item.textContent).toLowerCase()
  }))
}));

function filterQuestions() {
  const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const { section, questions } of topics) {
    const before = count;
    for (const { item, text } of questions) {
      item.hidden = !words.every(word => text.includes(word));
      if (!item.hidden) count++;
    }
    section.hidden = count === before;
  }
  statusLine.textContent = !words.length ? "" : count
    ? count + (count === 1 ? " question found" : " questions found")
    : "No matches. Try another search or choose a topic.";
}

search.hidden = false;
input.addEventListener("input", filterQuestions);
document.querySelector("main nav").addEventListener("click", event => {
  if (event.target.closest("a")) {
    input.value = "";
    filterQuestions();
  }
});
window.addEventListener("pageshow", filterQuestions);
