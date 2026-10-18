# Saintess stage assets

Applied 2026-10-08. Original source sheets are preserved beside the extracted sprites.

Tier 1 idle and walk use the user's original transparent 4×2 atlases, sliced in row-major order into eight frames each. Their pixels and alpha are retained. Idle runs at 170 ms/frame; walking at 90 ms/frame. Foot anchors and constant body scale keep the character grounded.

Tiers 1–9 have separate idle, walk, attack, cast, ultimate and hurt poses. The evolution charts contain one pose per state per tier, not eight motion frames. Those states use short transitions and restrained motion; they are not advertised as full frame-by-frame animation.

## Image editing

Mode: built-in image_gen image editing, transparent_background=true. No external API or key used.

Prompt set: Extract the provided Saintess characters from each evolution chart onto true transparency. Preserve the tier order, the six states (idle, walk, attack, cast, ultimate, hurt), costume, staff, halo and gold effects. Remove the black background, title, labels and table borders. Keep full staff tips, feet, wings and halos with padding. Do not redesign the character. Separate supplemental hurt and ultimate poses for all nine tiers into a row-major 3×3 transparent atlas with empty gutters and complete silhouettes.

The background extraction tool can reconstruct small details. These exports are derived assets, not pixel-identical copies of the opaque evolution charts. Low-tier ultimate poses 1–3 retain the more restrained chart versions. Generated transparent atlases are preserved as 1-4-transparent.png, 5-7-transparent.png, 8-9-transparent.png, hurt-transparent.png and ultimate-transparent.png.

Runtime manifest: manifest.json and ../../saint-tier-assets.js. Import script: ../../work/import-saint-tiers.py. Browser review: ../../saint-tier-preview.html.
