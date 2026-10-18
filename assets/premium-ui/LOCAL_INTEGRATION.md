# Premium UI v2.1 live integration · 2026-10-12

Source archive: `IdleSavior_Premium_UI_Kit_v2.zip`. Selected files were extracted without executing archive programs. `source-ui.css`, `INSTALL.md`, `DOM_CONTRACT.md`, reference images and `components.js` are retained for provenance/review; the page loads only `tokens.css` and `icons.js` from this directory.

The corrected `IdleSavior_Premium_UI_Kit_v2_1.zip` was downloaded and independently validated (SHA-256 `3146bbe0951a18ce64c12431197abb4e879049394de2956424d4935cd5dec5db`). Its tokens and design assets are byte-identical. The reviewed icon escaping and own-property lookup fixes are ported to the live icon namespace. The actual host continues to use its own selected-companion and safe DOM adapter; the downloaded demo/tests/scripts are not executed. Original v2 reference files above remain preserved.

`premium-ui.css` maps the supplied navy/cream/gold design to the actual host nodes. `premium-ui.js` adds presentation classes and rearranges only the existing navigation/toolbar. `fantasy-ui.js` retains the host public API and twelve actual screen paths. The archive shell, UI templates, demo data, example host and adapter do not run in the game. This avoids duplicated IDs, the fixed Raphael inventory demo, and unescaped host string templates.

Load `tokens.css` then `premium-ui.css` after legacy CSS. Preserve host script order; load `icons.js` before `fantasy-ui.js`, and `premium-ui.js` after `companion-ui.js`, before `farming-app.js`.

Host dependencies: `RPGUI.h`, existing legacy icon API as fallback, `IdleEngine.title/stats/need`, `CharacterSprites.draw`, `GameWindow.activate`, `FantasyUI.render`, existing server-backed `data-tab`/UUID handlers, live `CompanionUI` and `InventoryUI` renderers. No new fetch, timer, game loop, economy calculation, persistence or state mutation is added.

Existing selected-companion gear navigation keeps `data-selected-equipment`, `data-slot-filter`, and `data-inspect-item` contracts; actual inventory `equipmentHero` selects the host companion. Mission rewards, summons, sale/dismantle previews/confirmation and saves use the original server routes. Existing Phaser canvas and scale behavior remain owned by the battle renderer.
