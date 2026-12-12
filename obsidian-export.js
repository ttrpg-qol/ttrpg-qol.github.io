import { XP, bands, budget, difficulty } from './encounter-rules.js';
import { formatStatListBreaks } from './starfinder-stat-display.js';

export function obsidianUri(vault, file) {
  const params = new URLSearchParams({ vault, file, append: 'true', clipboard: 'true' });
  return `obsidian://new?${params}`;
}

const number = n => n.toLocaleString('en-US');
const labels = /(^|[;\n])(\s*)(Spell-Like Abilities|Defensive Abilities|Offensive Abilities|Other Abilities|Special Abilities|Fast Healing|Regeneration|Organization|Environment|Languages|Weaknesses|Immunities|Resistances|Vulnerabilities|Perception|Senses|Skills|Speed|Multiattack|Melee|Ranged|Fort|Ref|Will|Init|EAC|KAC|AC|HP|DR|SR|Aura|Space|Reach|Feats|Gear)(?=\s|:)/gim;
const table = (names, values) => [
  `| ${names.join(' | ')} |`,
  `| ${names.map(() => '---').join(' | ')} |`,
  `| ${values.map(v => v.trim().replace(/\|/g, '\\|')).join(' | ')} |`,
].join('\n');

function section(title, text) {
  let copy = formatStatListBreaks(text.trim());
  if (!copy) return '';
  let values, names, after = false;
  if (title === 'STATISTICS') {
    values = copy.match(/Str\s+([^;\n]+);\s*Dex\s+([^;\n]+);\s*Con\s+([^;\n]+);\s*Int\s+([^;\n]+);\s*Wis\s+([^;\n]+);\s*Cha\s+([^;\n]+)/i);
    names = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'];
  } else if (title === 'DEFENSE') {
    values = copy.match(/Fort\s+([+−-]\d+)\s*;\s*Ref\s+([+−-]\d+)\s*;\s*Will\s+([+−-]\d+)/i);
    names = ['Fort', 'Ref', 'Will']; after = true;
  }
  if (values) copy = copy.replace(values[0], '').trim();
  copy = copy.replace(labels, '$1$2**$3**').split('\n').map(line => line.trimEnd() + '  ').join('\n');
  const parts = [`#### ${title}`];
  if (values && !after) parts.push(table(names, values.slice(1)));
  if (copy.trim()) parts.push(copy);
  if (values && after) parts.push(table(names, values.slice(1)));
  return parts.join('\n\n');
}

export function encounterMarkdown(state, encounter, sourceParts) {
  const xp = encounter.reduce((sum, e) => sum + (XP[e.creature.cr] || 0) * e.count, 0);
  const lines = [`# Encounter (APL ${state.apl}, ${state.party} players)`, '',
    `**Difficulty:** ${difficulty(xp, state.apl)}  `, `**Total XP:** ${number(xp)} XP  `,
    `**Individual XP:** ${number(Math.round(xp / (state.party <= 3 ? 3 : state.party <= 5 ? 4 : 6)))} XP each`, '',
    '### XP Thresholds', ...bands.map((b, i) => `- **${b}:** ${number(budget(state.apl, i - 1))} XP`), '', '## Creatures'];
  for (const {creature: c, count} of encounter) {
    const source = sourceParts(c), core = source.core || '';
    const identity = core.match(/(?:LG|NG|CG|LN|N|CN|LE|NE|CE)\s+(?:Fine|Diminutive|Tiny|Small|Medium|Large|Huge|Gargantuan|Colossal)\s+[^\n]+/i)?.[0] || c.type || '';
    const boundaries = ['DEFENSE', 'OFFENSE', 'STATISTICS', 'ECOLOGY'].map(label => ({label, index: core.indexOf(label)})).filter(item => item.index >= 0).sort((a, b) => a.index - b.index);
    const block = [`[!info] ${count} × ${c.name} · CR ${c.cr}`, `**XP** ${number(XP[c.cr] || 0)} each · ${number((XP[c.cr] || 0) * count)} total  `,
      `**Source** ${c.source || `Alien Archive ${c.archive || 1}`}${c.page ? ` · p. ${c.page}` : ''}`, '', identity ? `*${identity}*` : ''];
    if (boundaries.length) {
      block.push('', section('SENSES & INITIATIVE', core.slice(0, boundaries[0].index).replace(identity, '')));
      boundaries.forEach((item, i) => block.push('', section(item.label, core.slice(item.index + item.label.length, boundaries[i + 1]?.index ?? core.length))));
    } else block.push('', section('STAT BLOCK', core || 'Stat block not available.'));
    if (source.abilities?.length) {
      block.push('', '#### SPECIAL ABILITIES');
      for (const ability of source.abilities) block.push('', `**${ability.name}**  \n${String(ability.text || '').replace(/\s*\n\s*/g, ' ')}`);
    }
    lines.push('', ...block.join('\n').split('\n').map(line => line ? `> ${line}` : '>'));
  }
  return lines.join('\n');
}
