const search = document.querySelector("#rule-search");
const category = document.querySelector("#rule-category");
const results = document.querySelector("#rule-results");
const status = document.querySelector("#rule-status");

function normalize(text) {
  return text.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ").trim();
}

function slug(text) {
  return normalize(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function sourcePages(topic) {
  const [first, last] = topic.pages;
  return first === last ? `p. ${first}` : `pp. ${first}–${last}`;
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

function blockText(block) {
  if (block.runs) return block.runs.map(([text]) => text).join("");
  if (block.type === "table") return [block.caption, ...block.headers, ...block.rows.flat()].join(" ");
  return [block.caption, block.alt].join(" ");
}

function ruleEntry(topic) {
  const link = element("a", "", "action-entry");
  const title = element("span", topic.title, "action-title");
  const metadata = element("span", topic.category, "action-meta");
  const matches = element("span", "", "rule-heading-matches");
  matches.hidden = true;
  title.append(metadata, matches);
  link.append(title, element("span", sourcePages(topic), "action-cost"));

  const sections = topic.blocks.filter(block => block.type === "heading").map(block => ({
    title: blockText(block),
    id: block.id,
  }));
  return {
    topic,
    link,
    matches,
    sections,
    href: `pf2e-rules.html?rule=${encodeURIComponent(slug(topic.title))}`,
    text: normalize([topic.title, topic.category, ...topic.blocks.map(blockText)].join(" ")),
  };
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

function ruleFigure(block) {
  const figure = element("figure", "", "rule-diagram");
  const image = element("img");
  image.src = block.image;
  image.alt = block.alt;
  image.loading = "lazy";
  figure.append(image, element("figcaption", block.caption));
  return figure;
}

function showTopic(topic) {
  document.querySelector(".action-filters").hidden = true;
  const back = document.querySelector('[aria-current="page"]');
  back.textContent = "All rules";
  back.removeAttribute("aria-current");
  const heading = document.querySelector("#rule-heading");

  if (!topic) {
    heading.textContent = "Rule topic not found";
    status.textContent = "Return to All rules to choose a topic.";
    return;
  }

  document.title = `${topic.title} — Pathfinder 2 rules — Relic`;
  heading.textContent = topic.title;
  heading.after(element("p", `Player Core · ${sourcePages(topic)}`, "rule-source"));
  status.hidden = true;

  const contents = element("details", "", "rule-contents");
  contents.append(element("summary", "On this page"));
  const navigation = element("nav");
  navigation.setAttribute("aria-label", "On this page");
  contents.append(navigation);
  const article = element("article", "", "action-rules");
  let list;
  for (const block of topic.blocks) {
    if (block.type === "bullet") {
      if (!list) {
        list = element("ul");
        article.append(list);
      }
      const item = element("li");
      appendRuns(item, block.runs);
      list.append(item);
      continue;
    }
    list = null;
    if (block.type === "table" || block.type === "figure") {
      article.append(block.type === "table" ? ruleTable(block) : ruleFigure(block));
      continue;
    }
    const node = element(block.type === "heading" ? `h${block.level}` : "p");
    appendRuns(node, block.runs);
    if (block.type === "heading") {
      node.id = block.id;
      const link = element("a", blockText(block));
      link.href = `#${block.id}`;
      navigation.append(link);
    }
    article.append(node);
  }
  if (navigation.childElementCount) results.append(contents);
  results.append(article);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

async function loadRules() {
  const response = await fetch("./data/pf2e-rules.json");
  if (!response.ok) throw new Error(`Rule data request returned ${response.status}`);
  const topics = await response.json();
  const requested = new URLSearchParams(location.search).get("rule");
  if (requested !== null) {
    showTopic(topics.find(topic => slug(topic.title) === requested));
    return;
  }

  for (const name of new Set(topics.map(topic => topic.category))) {
    category.add(new Option(name, name));
  }
  const entries = topics.map(ruleEntry);
  results.append(...entries.map(entry => entry.link));

  function filter() {
    const terms = normalize(search.value).split(" ").filter(Boolean);
    let count = 0;
    for (const entry of entries) {
      const matches = (!category.value || entry.topic.category === category.value)
        && terms.every(term => entry.text.includes(term));
      entry.link.hidden = !matches;
      if (!matches) continue;
      const sections = terms.length ? entry.sections.filter(section =>
        terms.every(term => normalize(section.title).includes(term))) : [];
      entry.matches.hidden = !sections.length;
      entry.matches.textContent = sections.map(section => section.title).join(" · ");
      entry.link.href = sections.length ? `${entry.href}#${sections[0].id}` : entry.href;
      count++;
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
