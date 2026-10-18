/** Map your EXISTING IDs to asset IDs; this example does not change your game IDs. */
import { SpritePlayer, CanvasSpriteRenderer, loadPack } from './sprite_player.mjs';

export async function createCharacterAnimation(baseURL, character, {
  skillMap = {},
  onSkillEffect = () => {},
  onBasicAttack = () => {},
  onFootstep = () => {},
  onComplete = () => {},
} = {}) {
  const { data, images } = await loadPack(baseURL, { character });
  let activeSkillId = null;
  const player = new SpritePlayer(data, {
    onEvent(event) {
      if (event.type === 'footstep') return onFootstep(event);
      if (event.animation === 'attack') return onBasicAttack(event);
      if (['hit', 'projectile', 'aoe', 'shield', 'heal', 'summon'].includes(event.type)) {
        onSkillEffect(activeSkillId, event);
      }
    },
    onComplete(event) {
      activeSkillId = null;
      onComplete(event);
    },
  });
  return {
    data, player, renderer: new CanvasSpriteRenderer(images),
    setState(existingState) {
      const states = { idle: 'idle', walk: 'walk', run: 'run', attack: 'attack',
        hit: 'hit', death: 'death', victory: 'victory' };
      if (!states[existingState]) throw new Error('Map this state before playing it');
      activeSkillId = null;
      return player.play(states[existingState], { restart: !['idle', 'walk', 'run'].includes(existingState) });
    },
    castSkill(existingSkillId) {
      const animation = skillMap[existingSkillId];
      if (!animation || !data.animations[animation]?.skill_id) throw new Error('Missing existing skill mapping');
      const started = player.play(animation, { restart: true });
      if (started) activeSkillId = existingSkillId;
      return started;
    },
    move(speedWorldPxPerSecond, mode = 'walk', scale = 1) {
      // Asset stride values refer to a 256px character at scale 1.
      player.setMovementSpeed(speedWorldPxPerSecond / scale, mode);
    },
  };
}
