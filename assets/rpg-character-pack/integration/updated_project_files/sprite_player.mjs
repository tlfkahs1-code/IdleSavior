/** Engine-independent, delta-time sprite playback. All frame/event indices are zero-based. */
export class SpritePlayer {
  constructor(data, { onEvent = () => {}, onComplete = () => {}, onFrame = () => {} } = {}) {
    this.data = data;
    this.onEvent = onEvent;
    this.onComplete = onComplete;
    this.onFrame = onFrame;
    this.rate = 1;
    this.paused = false;
    this.rootMotionDelta = { x: 0, y: 0 };
    this.play('idle', { force: true });
  }

  get clip() { return this.data.animations[this.animation]; }
  get currentFrame() { return this.clip.frames[this.frame]; }

  play(animation, { restart = false, force = false, rate = this.rate } = {}) {
    if (!this.data.animations[animation]) throw new Error(`Unknown animation: ${animation}`);
    if (this.animation === 'death' && animation !== 'death' && !force) return false;
    if (this.animation === animation && !restart) return true;
    if (!(Number.isFinite(rate) && rate > 0)) throw new RangeError('rate must be positive');
    this.animation = animation;
    this.frame = 0;
    this.elapsedMs = 0;
    this.finished = false;
    this.cycles = 0;
    this.rate = rate;
    this._enterFrame();
    return true;
  }

  _enterFrame() {
    this.onFrame({ animation: this.animation, frame: this.frame, cycle: this.cycles });
    for (const event of this.clip.events || []) {
      if (event.frame === this.frame) {
        this.onEvent({ ...event, animation: this.animation, cycle: this.cycles });
      }
    }
  }

  /** Advance real elapsed time, including every skipped frame's entry event. */
  update(deltaMs) {
    if (!(Number.isFinite(deltaMs) && deltaMs >= 0)) throw new RangeError('deltaMs must be finite and nonnegative');
    this.rootMotionDelta = { x: 0, y: 0 };
    if (this.paused || this.finished) return this.rootMotionDelta;
    let remaining = deltaMs * this.rate;
    // Consume a frame at a time: impact/launch events cannot disappear under a slow render tick.
    while (remaining > 0 && !this.finished) {
      const clip = this.clip;
      const duration = clip.durations_ms[this.frame];
      if (!(duration > 0)) throw new Error('Invalid frame duration');
      const step = Math.min(remaining, duration - this.elapsedMs);
      const root = clip.root_motion_px?.[this.frame] || 0;
      this.rootMotionDelta.x += root * step / duration;
      this.elapsedMs += step;
      remaining -= step;
      if (this.elapsedMs + 1e-8 < duration) break;
      this.elapsedMs = 0;
      if (this.frame + 1 < clip.frame_count) {
        this.frame++;
        this._enterFrame();
      } else if (clip.loop) {
        this.frame = 0;
        this.cycles++;
        this._enterFrame();
      } else {
        const completed = this.animation;
        // Mark complete before the callback so a callback may safely choose a new clip.
        this.finished = true;
        this.onComplete({ animation: completed });
        if (this.animation !== completed) continue;
        if (clip.end_behavior === 'hold') {
          this.frame = clip.frame_count - 1;
          break;
        }
        this.play(clip.next_animation || 'idle', { restart: true, force: true, rate: this.rate });
      }
    }
    return this.rootMotionDelta;
  }

  /** Match one complete gait cycle to a known world-space speed (at 1x asset scale). */
  setMovementSpeed(speedPxPerSecond, animation = 'walk') {
    if (!Number.isFinite(speedPxPerSecond)) throw new RangeError('Invalid movement speed');
    const speed = Math.abs(speedPxPerSecond);
    if (speed === 0) {
      this.play('idle', { rate: 1 });
      return;
    }
    const clip = this.data.animations[animation];
    if (!clip?.locomotion?.nominal_speed_px_s) throw new Error('Clip has no gait calibration');
    const rate = speed / clip.locomotion.nominal_speed_px_s;
    if (this.animation !== animation) this.play(animation, { rate });
    this.rate = rate;
  }

  seekFrame(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.clip.frame_count) throw new RangeError('Invalid frame');
    this.frame = index;
    this.elapsedMs = 0;
    this.finished = false;
    // Scrubbing never applies damage or fires gameplay events.
  }
}

export class CanvasSpriteRenderer {
  constructor(images) { this.images = images; }

  draw(ctx, player, x, y, { scale = 1, flipX = false, effects = true } = {}) {
    const clip = player.clip;
    const frame = player.currentFrame;
    const [ax, ay] = player.data.anchor_px;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flipX ? -scale : scale, scale);
    if (effects) this._effect(ctx, clip, player.frame, 'back');
    ctx.drawImage(this.images[clip.sheet], frame.rect[0], frame.rect[1], frame.rect[2], frame.rect[3],
      -ax, -ay, frame.rect[2], frame.rect[3]);
    if (effects) this._effect(ctx, clip, player.frame, 'front');
    ctx.restore();
  }

  _effect(ctx, clip, frame, layer) {
    const fx = clip.effects?.[layer];
    if (!fx) return;
    const [w, h] = fx.frame_size;
    const column = frame % fx.columns;
    const row = Math.floor(frame / fx.columns);
    const k = fx.scale;
    ctx.drawImage(this.images[fx.sheet], column * w, row * h, w, h,
      -fx.anchor_px[0] * k, -fx.anchor_px[1] * k, w * k, h * k);
  }
}

/** JSON paths are relative to the pack root, preserving folders in every engine. */
export async function loadPack(baseURL, { character = 'paladin' } = {}) {
  if (!['paladin', 'shaman'].includes(character)) throw new Error('Unknown character: ' + character);
  const root = new URL(baseURL, document.baseURI);
  const response = await fetch(new URL('animation_data/' + character + '.json', root));
  if (!response.ok) throw new Error(`Metadata request failed: ${response.status}`);
  const data = await response.json();
  const paths = new Set();
  for (const clip of Object.values(data.animations)) {
    paths.add(clip.sheet);
    for (const fx of Object.values(clip.effects || {})) paths.add(fx.sheet);
  }
  const images = {};
  await Promise.all([...paths].map(path => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { images[path] = image; resolve(); };
    image.onerror = () => reject(new Error(`Image load failed: ${path}`));
    image.src = new URL(path, root).href;
  })));
  return { data, images, renderer: new CanvasSpriteRenderer(images) };
}
