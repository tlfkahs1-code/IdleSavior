# Representative skill presentation — 2026-10-13

The active native Phaser scene uses `signature-skill-design.js` before `phaser-battle.js`. This is a presentation update; existing source images, actor pivots/scales, authored body/split-effect clips, server packets, damage, skill points, economy and saves are unchanged.

## Applied skills

- Dragon Knight: 홍염의 숨결 starts at the mounted dragon's mouth and reaches the actual struck enemy positions. 궁극기 · 홍염천룡참 uses a separate directional crescent strike, a short blade trail and sparse embers.
- Fallen Saint: 영원의 제단 and 흑화한 천벌 use rose-colored ground runes, drifting petals and curved ribbons. Recovery light belongs only to allies named by the packet's heal/revive/buff effects.
- High Priest: 천상의 성서 preserves the original eight-frame `ultimate_fx` body with baked effects. Added narrow golden pillars and floor runes appear at actual affected allies/enemies; another character body is never drawn.
- Eligible ultimates use a brief cropped portrait from existing idle art. Only one owner per packet and at most one every six seconds of presentation time. This never pauses the battle timeline. The old opening-only Dragon Knight text cutin was removed.

Charge begins at the authored action's start; target effects begin at the existing `.48` judgment. Positions include camera offset, actual actor scale/flip and approximate source-art hand/book/mouth locations. These locations are visual estimates, not new artist-provided per-frame anchor metadata. Fixed source anchors preserve the authored frames without modifying them.

## Readability and lifecycle

Representative casts use the skill slots and portrait instead of extra names crossing health bars. Simultaneous support messages become one compact popup per affected ally below the actor. Actual healing is summed; protection uses the server's final shield value (fallback: maximum reported shield, matching the engine's non-additive policy); cumulative attack buff is not added again. Bind messages use the longest actual duration per target; healing audio plays once per packet.

High quality has moving geometry. Low/reduced motion retain compact stationary feedback and omit portrait cutins. Off removes added effects. Effects baked into an original character frame remain part of that preserved frame. Existing transient caps remain 80/48/36. Scene timers and tweens freeze on paused/hidden/pending presentation; reset, shutdown, quality changes, travel and replacement packets clear signature objects. Other skills retain the previous generic/provided presentation.

Read-only scene diagnostics add `data-signature-fx` (last 12 cues), `data-signature-active-ids` and `data-signature-cutin-count`.

## Validation

Run Node from the game directory:

```
node signature-skill-design.test.cjs
node phaser-signature-skills.test.cjs
node phaser-loader-lifecycle.test.cjs
node phaser-timeline.test.cjs
node phaser-world-travel.test.cjs
node high-priest.test.cjs
node dragonknight-pack.test.cjs
```

The signature scene suite includes the existing 45 native effect checks and 75 additional integration checks: immutable 700/3600 ms packets and exact judgment, real target IDs, six simultaneous heroes/one cutin, rate gate, crop-only portraits, scaled mirrored anchors, support aggregation, quality and timer/tween cleanup. Loader lifecycle has 35 checks. Design, original High Priest/Dragon Knight packs, timeline and regional travel suites pass. New suites are registered in `verify-v3.cjs`; the full legacy suite was not rerun for this presentation update.

Actual browser inspection uses the real game and native renderer with a disposable SQLite fixture on `http://localhost:4190/`. Test party and enlarged test-monster HP exist only in that fixture. Browser proof and observations are in `outputs/ui-polish/signature-skills-browser-audit.json`, `signature-skills-cast.png`, `signature-skills-ultimate.png`, and `signature-skills-impact.png`. Live frontend reload on port 4177 confirms WebGL, no missing textures, the existing six party IDs and Fallen Saint cast/impact cues.

Browser checks cover three simultaneous representative skills, actual native portrait cropping, source/target alignment, cast then impact, pause and visual cleanup. Six-member contention and low/off/reduced branches are automated checks, not an additional six-member browser capture. FPS/CPU measurements on older hardware, every other class's visual polish, and new source art are not claimed.
