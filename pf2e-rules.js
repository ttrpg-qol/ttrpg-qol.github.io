const search = document.querySelector("#rule-search");
const category = document.querySelector("#rule-category");
const results = document.querySelector("#rule-results");
const status = document.querySelector("#rule-status");

function normalize(text) {
  return text.toLowerCase().replaceAll("’", "'").trim();
}

function ruleEntry(topic, section) {
  const details = document.createElement("details");
  details.className = "rule-topic";

  const summary = document.createElement("summary");
  summary.className = "action-entry";
  const title = document.createElement("span");
  title.className = "action-title";
  title.textContent = topic.title;
  const metadata = document.createElement("span");
  metadata.className = "action-meta";
  metadata.textContent = section;
  title.append(metadata);
  summary.append(title);

  const page = document.createElement("span");
  page.className = "action-cost";
  page.textContent = /^\d+$/.test(topic.pages) ? `p. ${topic.pages}` : `pp. ${topic.pages}`;
  summary.append(page);

  const body = document.createElement("div");
  body.className = "action-rules";
  for (const paragraph of topic.paragraphs) {
    const text = document.createElement("p");
    text.textContent = paragraph;
    body.append(text);
  }
  const source = document.createElement("p");
  source.className = "action-source";
  source.textContent = `Player Core · ${page.textContent}`;
  body.append(source);
  details.append(summary, body);
  return details;
}

async function loadRules() {
  const response = await fetch("./data/pf2e-rules.json");
  if (!response.ok) throw new Error(`Rule data request returned ${response.status}`);
  const sections = await response.json();
  const entries = sections.flatMap(section => {
    category.add(new Option(section.category, section.category));
    return section.topics.map(topic => ({
      category: section.category,
      node: ruleEntry(topic, section.category),
      searchText: normalize([topic.title, section.category, ...topic.paragraphs].join(" ")),
    }));
  });
  results.append(...entries.map(entry => entry.node));

  function filter() {
    const terms = normalize(search.value).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const entry of entries) {
      const matches = (!category.value || entry.category === category.value)
        && terms.every(term => entry.searchText.includes(term));
      entry.node.hidden = !matches;
      if (matches) count++;
    }
    status.textContent = count ? `${count} ${count === 1 ? "topic" : "topics"}` : "No rules match these filters.";
  }

  search.disabled = false;
  category.disabled = false;
  search.addEventListener("input", filter);
  category.addEventListener("change", filter);
  filter();
}

loadRules().catch(error => {
  status.textContent = "Couldn’t load the rules reference. Reload the page to try again.";
  console.error(error);
});
