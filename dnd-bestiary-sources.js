(() => {
// Full source titles follow the 5etools source map. ICC and WoW are archive-specific
// sources and are labeled by their commonly used titles.
const sourceNames = {
  ABH: "Astarion's Book of Hungers",
  "DrDe-BD": "Dragon Delves: Baker's Doesn't",
  MisMV2: "Misplaced Monsters: Volume 2",
  PL: "Project_Lamordia",
  RWG: "Red Wizards' Gambit",
  AAG: "Astral Adventurer's Guide",
  AI: "Acquisitions Incorporated",
  "AitFR-AVT": "Adventures in the Forgotten Realms: A Verdant Tomb",
  "AitFR-THP": "Adventures in the Forgotten Realms: The Hidden Page",
  AU: "Arcana Unleashed",
  AUD: "Arcana Unleashed: Deadfall",
  AZfyT: "A Zib for your Thoughts",
  BAM: "Boo's Astral Menagerie",
  BGDIA: "Baldur's Gate: Descent Into Avernus",
  BotG: "Bestiary of the Greenwold",
  BGG: "Bigby Presents: Glory of the Giants",
  BMT: "The Book of Many Things",
  CM: "Candlekeep Mysteries",
  CoA: "Chains of Asmodeus",
  CoS: "Curse of Strahd",
  CRCotN: "Critical Role: Call of the Netherdeep",
  DC: "Divine Contention",
  DitLCoT: "Descent into the Lost Caverns of Tsojcanth",
  DMG: "Dungeon Master's Guide",
  DSotDQ: "Dragonlance: Shadow of the Dragon Queen",
  EET: "Elemental Evil: Trinkets",
  EFA: "Eberron: Forge of the Artificer",
  EGW: "Explorer's Guide to Wildemount",
  ERLW: "Eberron: Rising from the Last War",
  FRAiF: "Forgotten Realms: Adventures in Faerûn",
  FRHoF: "Forgotten Realms: Heroes of Faerûn",
  FTD: "Fizban's Treasury of Dragons",
  GGR: "Guildmasters' Guide to Ravnica",
  GoS: "Ghosts of Saltmarsh",
  "HAT-LMI": "Honor Among Thieves: Legendary Magic Items",
  HftT: "Hunt for the Thessalhydra",
  HotB: "Heroes of the Borderlands",
  HotDQ: "Hoard of the Dragon Queen",
  ICC: "World of Warcraft: Icecrown Citadel",
  IDRotF: "Icewind Dale: Rime of the Frostmaiden",
  IMR: "Infernal Machine Rebuild",
  JttRC: "Journeys through the Radiant Citadel",
  KftGV: "Keys from the Golden Vault",
  LFL: "Lorwyn: First Light",
  LLK: "Lost Laboratory of Kwalish",
  LMoP: "Lost Mine of Phandelver",
  LoX: "Light of Xaryxis",
  MCV2DC: "Monstrous Compendium Volume 2: Dragonlance Creatures",
  MM: "Monster Manual",
  MOT: "Mythic Odysseys of Theros",
  MTF: "Mordenkainen's Tome of Foes",
  NF: "Netheril's Fall",
  "NRH-AT": "NERDS Restoring Harmony: Adventure Together",
  "NRH-TLT": "NERDS Restoring Harmony: The Lost Tomb",
  OGA: "One Grung Above",
  OotA: "Out of the Abyss",
  PaBTSO: "Phandelver and Below: The Shattered Obelisk",
  PHB: "Player's Handbook",
  PotA: "Princes of the Apocalypse",
  PSX: "Plane Shift: Ixalan",
  QftIS: "Quests from the Infinite Staircase",
  RHW: "Ravenloft: The Horrors Within",
  RMBRE: "The Lost Dungeon of Rickedness: Big Rick Energy",
  RoT: "The Rise of Tiamat",
  RoTOS: "The Rise of Tiamat Online Supplement",
  SatO: "Sigil and the Outlands",
  SCC: "Strixhaven: A Curriculum of Chaos",
  SDW: "Sleeping Dragon's Wake",
  SKT: "Storm King's Thunder",
  TCE: "Tasha's Cauldron of Everything",
  TftYP: "Tales from the Yawning Portal",
  ToA: "Tomb of Annihilation",
  TTP: "The Tortle Package",
  UtHftLH: "Uni and the Hunt for the Lost Horn",
  VEoR: "Vecna: Eve of Ruin",
  VGM: "Volo's Guide to Monsters",
  VRGR: "Van Richten's Guide to Ravenloft",
  WBtW: "The Wild Beyond the Witchlight",
  WDH: "Waterdeep: Dragon Heist",
  WDMM: "Waterdeep: Dungeon of the Mad Mage",
  WoW: "World of Warcraft",
  WttHC: "Stranger Things: Welcome to the Hellfire Club",
  XDMG: "Dungeon Master's Guide (2024)",
  XGE: "Xanathar's Guide to Everything",
  XMM: "Monster Manual (2024)",
  XMtS: "X Marks the Spot",
  XPHB: "Player's Handbook (2024)",
};

function getSourceName(code) {
  return sourceNames[code] ?? code;
}

function getSourceLabel(code) {
  const name = getSourceName(code);
  return name === code ? code : `${name} (${code})`;
}

function matchesSourceSearch(code, query) {
  const normalizedQuery = String(query ?? "").trim().toLocaleLowerCase();
  return !normalizedQuery || `${getSourceName(code)} ${code}`.toLocaleLowerCase().includes(normalizedQuery);
}

window.dndBestiarySourceLabel = getSourceLabel;
})();
