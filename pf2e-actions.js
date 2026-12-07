const search = document.querySelector("#action-search");
const skill = document.querySelector("#action-skill");
const proficiency = document.querySelector("#action-proficiency");
const category = document.querySelector("#action-category");
const results = document.querySelector("#action-results");
const status = document.querySelector("#action-status");

function normalize(text) {
  return text.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ").trim();
}

function actionCost(action) {
  if (action.cost) return action.cost === 1 ? "1 action" : `${action.cost} actions`;
  if (action.timing) return action.timing;
  if (action.encounterCost) return "Exploration / 1 action";
  if (action.traits.includes("exploration")) return "Exploration";
  if (action.traits.includes("downtime")) return "Downtime";
  return action.duration ?? "Variable time";
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function actionSlug(action) {
  return action.name.toLowerCase().replaceAll(" ", "-");
}

function appendRuns(node, runs) {
  for (const [text, bold, italic] of runs) {
    let child = document.createTextNode(text);
    if (italic) {
      const emphasis = element("em");
      emphasis.append(child);
      child = emphasis;
    }
    if (bold) {
      const strong = element("strong");
      strong.append(child);
      child = strong;
    }
    node.append(child);
  }
}

function ruleTable(block) {
  const wrapper = element("div", "", "action-table");
  const table = element("table");
  table.createCaption().textContent = block.caption;
  const headers = table.createTHead().insertRow();
  for (const label of block.headers) {
    const header = element("th", label);
    header.scope = "col";
    headers.append(header);
  }
  const body = table.createTBody();
  for (const values of block.rows) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  }
  wrapper.append(table);
  return wrapper;
}

function outcomeLabel(block) {
  if (block.type !== "label" || !block.runs[0][1]) return "";
  const label = block.runs[0][0].trim();
  return /^(Critical )?(Success|Failure)$/.test(label) ? label : "";
}

function outcomeTable(blocks) {
  const table = element("table", "", "action-outcomes");
  table.createCaption().textContent = "Outcomes";
  const body = table.createTBody();
  let description;
  for (const block of blocks) {
    const label = outcomeLabel(block);
    if (label) {
      const row = body.insertRow();
      const header = element("th", label);
      header.scope = "row";
      row.append(header);
      description = row.insertCell();
    }
    const paragraph = element("p");
    appendRuns(paragraph, label ? block.runs.slice(1) : block.runs);
    description.append(paragraph);
  }
  return table;
}

function isExampleHeading(block) {
  if (block.type !== "heading") return false;
  const heading = searchableRules(block).trim();
  return /^Samples?\b|\bExamples?$|^(Recall Knowledge Tasks|Sense Direction Tasks|Harsk Makes Tea|Lem Performs)$/i.test(heading);
}

function costBadge(action) {
  const cost = element("span", "", "action-cost");
  const iconCount = action.cost ?? action.encounterCost;
  if (iconCount) {
    const icons = element("span", "", "action-icons");
    icons.setAttribute("aria-hidden", "true");
    for (let count = 0; count < iconCount; count++) icons.append(element("span"));
    cost.append(icons);
  } else if (action.timing) {
    const symbol = element("span", action.timing === "Reaction" ? "↶" : "◇", "action-symbol");
    symbol.setAttribute("aria-hidden", "true");
    cost.append(symbol);
  }
  cost.append(actionCost(action));
  return cost;
}

function actionMetadata(action) {
  if (action.category) return action.category;
  return [...action.skills, action.trained ? "Trained" : "Untrained"].join(" · ");
}

function actionEntry(action) {
  const link = element("a", "", "action-entry");
  link.href = `pf2e-actions.html?action=${encodeURIComponent(actionSlug(action))}`;
  const title = element("span");
  title.append(
    element("span", action.name, "action-title"),
    element("span", actionMetadata(action), "action-meta"),
  );
  link.append(title, costBadge(action));
  return link;
}

function appendRuleBlocks(container, blocks) {
  let section = container;
  let list;
  for (const block of blocks) {
    if (block.type === "bullet") {
      if (!list) {
        list = element("ul");
        section.append(list);
      }
      const item = element("li");
      appendRuns(item, block.runs);
      list.append(item);
      continue;
    }
    list = null;
    if (block.type === "heading" || block.type === "table") section = container;
    if (block.type === "table") {
      section.append(ruleTable(block));
      continue;
    }
    if (isExampleHeading(block)) {
      section = element("details", "", "action-example");
      section.append(element("summary", searchableRules(block)));
      container.append(section);
      continue;
    }
    const paragraph = element(block.type === "heading" ? "h2" : "p");
    appendRuns(paragraph, block.runs);
    section.append(paragraph);
  }
}

function actionRules(action) {
  const rules = element("article", "", "action-rules");
  if (action.traits.length) {
    const traits = element("div", "", "action-traits");
    for (const trait of action.traits) traits.append(element("span", trait));
    rules.append(traits);
  }
  const { blocks } = action;
  const firstOutcome = blocks.findIndex(outcomeLabel);
  const lastOutcome = blocks.findLastIndex(outcomeLabel);
  if (firstOutcome < lastOutcome) {
    appendRuleBlocks(rules, blocks.slice(0, firstOutcome));
    rules.append(outcomeTable(blocks.slice(firstOutcome, lastOutcome + 1)));
    appendRuleBlocks(rules, blocks.slice(lastOutcome + 1));
  } else {
    appendRuleBlocks(rules, blocks);
  }
  const firstPage = action.pages[0];
  const lastPage = action.pages.at(-1);
  const pages = firstPage === lastPage ? `p. ${firstPage}` : `pp. ${firstPage}–${lastPage}`;
  rules.append(element("p", `Player Core · ${pages}`, "action-source"));
  return rules;
}

function searchableRules(block) {
  if (block.type === "table") return [block.caption, ...block.headers, ...block.rows.flat()].join(" ");
  return block.runs.map(([text]) => text).join("");
}

async function loadActions() {
  const datasets = await Promise.all(["pf2e-actions", "pf2e-playing-actions"].map(async name => {
    const response = await fetch(`./data/${name}.json`);
    if (!response.ok) throw new Error(`Action data request returned ${response.status}`);
    return response.json();
  }));
  const actions = datasets.flat();
  actions.sort((a, b) => a.name.localeCompare(b.name));
  const params = new URLSearchParams(location.search);
  const requestedAction = params.get("action");
  if (requestedAction !== null) {
    document.querySelector(".action-filters").hidden = true;
    const back = document.querySelector('[aria-current="page"]');
    back.removeAttribute("aria-current");
    back.textContent = "All actions";
    const heading = document.querySelector("#action-heading");
    const action = actions.find(entry => actionSlug(entry) === requestedAction);
    if (!action) {
      heading.textContent = "Action not found";
      status.textContent = "Return to All actions to choose an entry.";
      return;
    }
    document.title = `${action.name} — Pathfinder 2 actions — Relic`;
    heading.textContent = action.name;
    document.querySelector("#action-chapter").lastChild.textContent = action.category
      ? " PLAYER CORE · CHAPTER 8" : " PLAYER CORE · CHAPTER 4";
    const metadata = element("div", "", "action-detail-meta");
    metadata.append(element("p", actionMetadata(action), "action-meta"), costBadge(action));
    heading.after(metadata);
    status.hidden = true;
    results.append(actionRules(action));
    return;
  }

  const skills = [...new Set(actions.flatMap(action => action.skills))].sort();
  for (const name of skills) skill.add(new Option(name, name));
  const categories = [...new Set(actions.map(action => action.category ?? "Skill action"))].sort();
  for (const name of categories) category.add(new Option(name, name));
  if (categories.includes(params.get("category"))) category.value = params.get("category");
  const requestedSkill = params.get("skill");
  const initialSkill = skills.find(name => name.toLowerCase() === requestedSkill?.toLowerCase());
  if (initialSkill) skill.value = initialSkill;

  const entries = actions.map(action => ({
    skills: action.skills,
    category: action.category ?? "Skill action",
    proficiency: action.trained === null ? "" : action.trained ? "trained" : "untrained",
    node: actionEntry(action),
    text: normalize([
      action.name, ...action.skills, ...action.traits, actionCost(action),
      actionMetadata(action),
      ...action.blocks.map(searchableRules),
    ].join(" ")),
  }));
  results.append(...entries.map(entry => entry.node));

  function filter() {
    const terms = normalize(search.value).split(" ").filter(Boolean);
    let count = 0;
    for (const entry of entries) {
      const matches = (!skill.value || entry.skills.includes(skill.value))
        && (!proficiency.value || entry.proficiency === proficiency.value)
        && (!category.value || entry.category === category.value)
        && terms.every(term => entry.text.includes(term));
      entry.node.hidden = !matches;
      if (matches) count++;
    }
    status.textContent = count ? `${count} ${count === 1 ? "action" : "actions"}` : "No actions match these filters.";
  }

  search.disabled = false;
  skill.disabled = false;
  proficiency.disabled = false;
  category.disabled = false;
  search.addEventListener("input", filter);
  skill.addEventListener("change", filter);
  proficiency.addEventListener("change", filter);
  category.addEventListener("change", filter);
  filter();
}

loadActions().catch(error => {
  status.textContent = "Couldn’t load the action rules. Reload the page to try again.";
  console.error(error);
});
