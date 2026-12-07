export async function loadConditionData() {
  const response = await fetch("./data/pf2e-conditions.json");
  if (!response.ok) throw new Error(`Condition data request returned ${response.status}`);
  return response.json();
}

export function conditionBlockText(block) {
  return block.runs.map(([text]) => text).join("");
}

export function appendConditionBlocks(container, blocks, headingLevel) {
  let list;
  for (const block of blocks) {
    let node;
    if (block.type === "bullet") {
      if (!list) {
        list = document.createElement("ul");
        container.append(list);
      }
      node = document.createElement("li");
      list.append(node);
    } else {
      list = null;
      node = document.createElement(block.type === "heading" ? `h${headingLevel}` : "p");
      container.append(node);
    }

    for (const [text, bold, italic] of block.runs) {
      let run = document.createTextNode(text);
      if (italic) {
        const emphasis = document.createElement("em");
        emphasis.append(run);
        run = emphasis;
      }
      if (bold) {
        const strong = document.createElement("strong");
        strong.append(run);
        run = strong;
      }
      node.append(run);
    }
  }
}

export function conditionSidebar(sidebar, headingLevel) {
  const callout = document.createElement("aside");
  callout.className = "condition-sidebar";
  callout.id = sidebar.id;
  const title = document.createElement(`h${headingLevel}`);
  title.textContent = sidebar.title;
  callout.append(title);
  appendConditionBlocks(callout, sidebar.blocks, headingLevel + 1);
  const source = document.createElement("p");
  source.className = "action-source";
  source.textContent = `Player Core · p. ${sidebar.page}`;
  callout.append(source);
  return callout;
}
