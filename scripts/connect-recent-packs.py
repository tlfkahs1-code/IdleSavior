from pathlib import Path
root = Path(__file__).resolve().parents[1]
def change(file, edits):
    path = root / file
    text = path.read_text(encoding='utf-8')
    for before, after in edits:
        if after in text:
            continue
        assert before in text, (file, before[:120])
        text = text.replace(before, after, 1)
    path.write_text(text, encoding='utf-8')
change('phaser-timeline.js', [("q.home=positions[i];q.destination", "if(root.RecentCharacterPack?.owns(h)){q.animation=root.RecentCharacterPack.pose(h,q,event,hp,this.clock,this.recentCharacters,journey);q.bob=0;if(!['idle','battle_idle','walk','back_walk','run','sprint','hit','death'].includes(q.animation.state))q.facing='right';}q.home=positions[i];q.destination")])
change('phaser-battle.js', [
    ("flying=!root.RPGCharacterMotion?.owns(h.job)", "flying=!root.RecentCharacterPack?.owns(h)&&!root.RPGCharacterMotion?.owns(h.job)"),
    ("render(shot){this.world(shot);", "render(shot){this.ensureRecentAssets(shot.active,shot.heroPoses);this.world(shot);"),
    ("this.rpgLayers(a,q,host,shot);this.health", "this.rpgLayers(a,q,host,shot);if(root.RecentCharacterPack?.owns(h))this.recentLayers(a,q,host,shot);this.health"),
    ("...Object.values(a.rpgLayers||{})]", "...Object.values(a.rpgLayers||{}),...Object.values(a.recentLayers||{})]"),
    ("else if(!['priest','saint','fallen','grandmaster'].includes(a.job))", "else if(!root.RecentCharacterPack?.owns(a.job)&&!['priest','saint','fallen','grandmaster'].includes(a.job))"),
    ("else if(!['knight','saint','fallen','grandmaster'].includes(a.job))", "else if(!root.RecentCharacterPack?.owns(a.job)&&!['knight','saint','fallen','grandmaster'].includes(a.job))"),
    ("if(a.damage>0&&!['warrior'", "if(a.damage>0&&!root.RecentCharacterPack?.owns(a.job)&&!['warrior'"),
    ("const frozen=state.paused||document.hidden", "const frozen=state.paused||this.recentPending.size>0||document.hidden")
])
change('character-sprites.js', [("const j=E.jobs[h.job];if(['paladin'", "const j=E.jobs[h.job];if(root.RecentCharacterPack?.portrait(ctx,h,x,y,s*34))return;if(['paladin'")])
change('game-v2.html', [
    ('</head>', '<link rel="stylesheet" href="assets/premium-ui/tokens.css"><link rel="stylesheet" href="premium-ui.css"></head>'),
    ('<script src="game-data.js">', '<script src="recent-character-data.js"></script><script src="game-data.js">'),
    ('<script src="hero-visual-sizes.js">', '<script src="sd-character-data.js"></script><script src="sd-character-assets.js"></script><script src="sd-character-motion.js"></script><script src="raphael-data.js"></script><script src="raphael-assets.js"></script><script src="raphael-motion.js"></script><script src="recent-character-runtime.js"></script><script src="hero-visual-sizes.js">'),
    ('<script src="fantasy-ui.js">', '<script src="assets/premium-ui/icons.js"></script><script src="fantasy-ui.js">'),
    ('<script src="farming-app.js">', '<script src="premium-ui.js"></script><script src="farming-app.js">')
])
print('Native packs, split layers, portraits and premium UI connected to live game-v2.html.')
