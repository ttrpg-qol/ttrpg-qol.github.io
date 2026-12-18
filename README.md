# Relic Item Browser

A searchable field guide for the item datasets under `data/sources/`. Each source has its own JSON file, and `data/manifest.json` lists the source codes and item counts.

The home page is a neutral system chooser. The D&D 5e browser is available at `/dnd.html`; the Pathfinder 2e browser is at `/pf2e.html`. The PF2E page loads the public item index and source data from the [Pf2eTools repository](https://github.com/Pf2eToolsOrg/Pf2eTools) when opened, and expands item variants for browsing. An internet connection is required for that page. The Starfinder 1E bestiary is at `/starfinder.html`, and its encounter builder is at `/encounter.html`. The builder uses the local creature data, supports shareable encounter links, player mode, and Markdown export.

The system-independent dungeon creator is available from the home page. It imports the map maker from [ttrpgmaps](https://github.com/nielsjani/ttrpgmaps) at commit `292adc9458eaeaeab36091d82f50eb56ff3663d7`, including its artwork, map save files, and synchronized player view. Its source and build configuration live in `dungeon-creator/`; to rebuild it, run `npm ci` and `npm run build` in that directory. The compiled application is included so the main server does not require a separate build.

## Run locally

Requires Node.js 22 or later. Filled Pathfinder character sheet PDFs can be imported locally; the app reads their form fields with `pypdf` (the bundled Codex Python runtime is detected automatically, or set `PYTHON_PATH` to a Python interpreter with `pypdf` installed). Pathbuilder URL import also remains available and requires Google Chrome or Microsoft Edge; the importer may open a browser window for Pathbuilder's verification check. Set `CHROME_PATH` if the browser executable is outside the default Windows locations. Start the local server with:

```sh
node server.js
```

Then open <http://127.0.0.1:4174>.

## Feature flags

The PF2E Character Sheet entry on the home page is hidden by default. To show it, set `characterSheet` to `true` in `feature-flags.js`.

## Tests

Run the item filtering and summary unit tests with:

```sh
node --test
```

The D&D 5e bestiary is available at `/dnd-bestiary.html`. Its creature and legendary group data is stored locally in `data/dnd-bestiary.json`, including inherited records and generated versions. The current import was generated from [5etools source](https://github.com/5etools-mirror-3/5etools-src) commit `01b77a4f43acd1de2822250d1046f1a4d83334ec` using its own data merger. Run the application through the local server (`node server.js`).

To refresh the import, clone the 5etools source repository locally, then run `node scripts/import-dnd-bestiary.mjs path/to/5etools-src` with Node 24 or later. The importer validates copy resolution, unique creature identities, and legendary group references before writing the dataset.

The system-independent hexcrawl creator is available at `/hexcrawl.html`. It provides a numbered terrain map, a GM hex key, browser-local autosave, JSON import/export, and a printable key. Hex size is recorded in miles; travel and discovery rules are left to the GM. Inspired by [The Alexandrian’s hexcrawl series](https://thealexandrian.net/wordpress/17308/roleplaying-games/hexcrawl).
