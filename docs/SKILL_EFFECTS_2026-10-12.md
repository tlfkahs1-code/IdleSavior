# Native skill effects — 2026-10-12

The active renderer is `phaser-battle.js`. Canvas `skills-fx.js` and `provided-fx.js` are not invoked by this battle scene.

## Changes

- Skill cast cues use each character pack's authored action start. Classic characters use the existing `.28` action start.
- Dedicated 16-frame skill effect sheets start 160 ms before the immutable packet's `.48` hero judgment. Previously they always started at `.30` and expired after 340 ms, which could remove them before judgment on longer authored packets.
- Existing pure fighter, knight, cleric, sorcerer, saint and fallen effect sheets remain in use. Their original assets are unchanged. Frames are advanced for a late cue, and projectiles use the remaining time until judgment.
- Every skill gets a caster floor sigil and name, then class-colored target graphics at judgment: sword cuts, flame bursts, holy columns, shadow seals, shields, healing and resurrection. Target IDs come from the packet's impacts/heals/shields/buffs/bindings.
- Dragon Knight, High Priest, Paladin, Shaman, SD Priest, Sword Saint and Raphael keep their original body and authored effect presentation. Added feedback is drawn with Graphics; it never adds a second body sprite.
- Provided support, impact and growth atlases use additive blending to improve visibility without changing their transparent source images.

## Preferences and lifetime

`BattleArt.configureEffects({ quality: 'high' | 'low' | 'off' })` controls presentation only. High uses supplied sheets and animated geometry. Low retains compact static target symbols. Reduced motion also uses static geometry and disables camera shake. Off suppresses skill embellishments and separate authored effect layers; effects baked into a preserved character frame remain part of that original frame.

Effects expire on the Phaser scene clock, which already freezes with paused, hidden and resource-pending presentation. Live transient objects are capped at 80 in high, 48 in low and 36 with reduced motion. Culling, reset, shutdown and preference changes remove their timers and tweens. No damage, economy, persistence, RNG or API handling changed.

Read-only scene diagnostics: `data-effect-quality`, `data-skill-fx-count`, `data-skill-cast-count`, `data-skill-impact-count`, and `data-skill-fx` (last 12 cast/impact records with names and target IDs). The existing effect count includes floating damage labels as well.

## Validation

`node phaser-skill-effects.test.cjs` exercises the real Timeline and native BattleScene using synthetic packets and in-memory Phaser objects: long-packet sheet timing, all seven newer packs, exact targets/camera offset, one cast/impact per packet, packet immutability, low/off/reduced preferences, lifetime/culling, immediate quality changes and reset cleanup.

Existing timeline, loader lifecycle, atlas preservation, recent-pack integration, RPG, Dragon Knight, High Priest, sheet animation and audio tests also passed. This automated harness does not verify browser rendering; live visual QA is performed separately.
