# Raphael runtime resources

Imported from `Raphael_Tier10_24motions_268frames.zip`. Original body and effect PNG bytes, original animation JSON, and the source README/install guide are preserved. No ZIP JavaScript or Python was executed. Authoring, previews, individual PNG frames, embedded base64 assets, and the supplied demo player are omitted from the live runtime.

Load the game's new `raphael-data.js`, `raphael-assets.js`, and `raphael-motion.js` in that order. The default game class ID is `raphael`. `RaphaelData.configure({classId: 'saint'})` can explicitly route an existing class to these presentation resources; it does not grant a character, change skills, or modify a save.

- `RaphaelAssets.classKey(heroOrJob)` returns `raphael` for the configured class.
- `RaphaelAssets.resourceGet(keyOrHero)` returns body `actions` and `effects[clip][back/front]` frame arrays.
- `RaphaelAssets.manifestsFor(keyOrJob)` returns the active class's body/effect atlas descriptors. Registration adds no entries to the startup preload list.
- `RaphaelAssets.register(PhaserBattleAssets)` installs only the resource descriptor and a preserving hero-key resolver.
- `RaphaelPortrait.load()` requests just the idle sheet when a portrait is needed. `draw(ctx,hero,x,y,height)` draws its first body cell anchored at the feet.

There are 24 motions and 268 body frames; the synchronized back/front effects contain the same frame counts. Generated Phaser atlases use numeric string frame names, full untrimmed 256×256 cells, and source sheet order. All layers use the fixed `(128,224)` foot pivot and ordinary alpha compositing. The original `durations_ms` are authoritative. Source artwork faces right; mirroring must apply equally to body, layers, and attachment offsets.

`RaphaelMotion` exposes `owns`, `clips`, `duration`, `impact`, `strike`, `action`, `frame`, `actionTiming`, `frameAt`, `packetDuration`, `holdAfter`, `pose`, and `events`. Timing APIs use `(job,clipName,...)`, matching the other resource providers. Non-loop attacks return to their declared `combat_idle`; death holds its final frame. Source victory, ceremony, and stun hold semantics remain in metadata. Movement sampling uses the source nominal speed and actual world distance.

The existing battle packet remains the single authority for hits, healing, shields, costs, and saves. Source events are metadata for visual timing only: this provider does not emit damage callbacks. Reflect aligns its damage frame after the earlier parry; Seraph aligns its ultimate after the earlier shield. Combo's three visual events never become three additional game damage applications. Projectile launch metadata must feed the game's existing visual timeline rather than a second projectile/gameplay loop.

`integration-manifest.json` records source-byte hashes and PNG validation. `raphael-pack.test.cjs` verifies 24 motions, 268 body frames, 72 sheets, original timing/pivots, split-layer synchronization, lazy registration, class routing, packet alignment, one-shot return, and death hold. Actual battle/UI integration is owned by the game's existing renderer and navigation code.
