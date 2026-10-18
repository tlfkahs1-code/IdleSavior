# Shaman Passive VFX v1 integration

The source ZIP is retained at `incoming/IdleSavior_Shaman_Passive_VFX_3Pack_v1.zip`. Supplier files were checked against its SHA-256 manifest before importing. The browser game loads only the three 1024x1024 RGBA atlases and the matching 16-frame atlas metadata; source files and supplier QA remain in the archive.

| Asset | Existing authoritative event used for this visual | Runtime behavior |
|---|---|---|
| `curse_echo` | A Shaman attack packet carries a positive existing curse value and reports positive damage to that target. | Plays on that damaged enemy. The old procedural Shaman curse cue is suppressed for this packet to avoid a duplicate. |
| `spirit_guard` | The existing Shaman `soul_barrier` action reports a positive shield grant for an ally. | Plays on that ally when the shield is granted. The current packet does not retain shield-source attribution on later absorption, so this is not claimed as an absorption-triggered passive. |
| `soul_resonance` | The existing Shaman `spirit_summon` action reports a positive heal on an ally. | Plays on each actually healed ally. No low-health threshold was added because the supplier proposal did not define one. |

All three are visual reactions only. They add no proc chance, cooldown, status, damage, healing, shield, target selection, or persisted character/gameplay state. The authored animation is 16 frames at 40 ms (640 ms, one-shot) with the fixed `[128,232]` foot pivot. Low/reduced-quality mode shows a static frame briefly; effects-off suppresses them. If an atlas is unavailable, existing visual feedback remains as fallback.

Validation in this project: asset contracts and checksums, mocked native Phaser event routing, real Shaman target/ally IDs, one-shot timing, duplicate suppression, quality and teardown behavior. No live-account data, SQLite save, or running port-4177 server was read or changed. No phone/FPS measurement or real-browser visual capture was performed.
