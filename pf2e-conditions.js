import { appendConditionBlocks, conditionBlockText, conditionSidebar, loadConditionData } from "./pf2e-condition-content.js";

const search = document.querySelector("#condition-search");
const group = document.querySelector("#condition-group");
const results = document.querySelector("#condition-results");
const status = document.querySelector("#condition-status");

function conditionEntry(condition, sidebar) {
  const details = document.createElement("details");
  details.className = "condition-entry";
  const summary = document.createElement("summary");
  summary.className = "action-entry";
  const title = document.createElement("span");
  title.className = "action-title";
  title.textContent = condition.name;
  if (condition.group !== "Other conditions") {
    const metadata = document.createElement("span");
    metadata.className = "action-meta";
    metadata.textContent = condition.group;
    title.append(metadata);
  }
  const pages = document.createElement("span");
  pages.className = "action-cost";
  pages.textContent = condition.pages.length === 1
    ? `p. ${condition.pages[0]}` : `pp. ${condition.pages.join("–")}`;
  summary.append(title, pages);

  const body = document.createElement("div");
  body.className = "action-rules";
  appendConditionBlocks(body, condition.blocks, 2);
  if (sidebar) body.append(conditionSidebar(sidebar, 2));
  details.append(summary, body);
  return details;
}

function normalize(text) {
  return text.toLowerCase().replaceAll("’", "'").trim();
}

async function loadConditions() {
  const { conditions, notes, sidebars } = await loadConditionData();
  const notesContent = document.querySelector("#condition-notes-content");
  appendConditionBlocks(notesContent, notes, 2);
  for (const sidebar of sidebars) {
    if (sidebar.id !== "persistent-damage-rules") notesContent.append(conditionSidebar(sidebar, 2));
  }
  document.querySelector("#condition-notes").hidden = false;

  const groups = [...new Set(conditions.map(condition => condition.group))].sort();
  for (const name of groups) group.add(new Option(name, name));
  const entries = conditions.map(condition => {
    const sidebar = condition.name === "Persistent Damage"
      ? sidebars.find(entry => entry.id === "persistent-damage-rules") : undefined;
    return {
      condition,
      node: conditionEntry(condition, sidebar),
      text: normalize([
        condition.name, condition.group, ...condition.blocks.map(conditionBlockText),
        sidebar?.title ?? "", ...(sidebar?.blocks.map(conditionBlockText) ?? []),
      ].join(" ")),
    };
  });
  results.append(...entries.map(entry => entry.node));

  function filter() {
    const query = normalize(search.value);
    const terms = query.split(/\s+/).filter(Boolean);
    const nameMatches = [];
    const textMatches = [];
    for (const entry of entries) {
      const matches = (!group.value || entry.condition.group === group.value)
        && terms.every(term => entry.text.includes(term));
      entry.node.hidden = !matches;
      if (matches) {
        const nameMatch = query && normalize(entry.condition.name).includes(query);
        (nameMatch ? nameMatches : textMatches).push(entry.node);
      }
    }
    results.prepend(...nameMatches, ...textMatches);
    const count = nameMatches.length + textMatches.length;
    status.textContent = count
      ? `${count} ${count === 1 ? "condition" : "conditions"}` : "No conditions match these filters.";
  }

  search.disabled = false;
  group.disabled = false;
  search.addEventListener("input", filter);
  group.addEventListener("change", filter);
  filter();
}

loadConditions().catch(error => {
  status.textContent = "Couldn’t load the conditions. Reload the page to try again.";
  console.error(error);
});
