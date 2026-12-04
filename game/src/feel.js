// Juice (game-feel), kept visual-only: trauma-based screen shake, a short
// hit-stop on discovery, particle bursts and floating number pops. None of
// it touches the simulation — the shake moves the camera offset, the
// hit-stop scales the frame's delta, and both snap back to rest, so the
// game never ends a frame off-centre or frozen.
import { JUICE } from './config.js';

export function createFeel() {
  let trauma = 0;
  let time = 0;
  let hitStopLeft = 0;
  let hitStopId = 0;
  const particles = [];
  const pops = [];

  function addTrauma(amount) {
    trauma = Math.min(1, trauma + amount);
  }

  /** Freeze the world briefly (discovery landing). Only the newest call owns the restore. */
  function hitStop(duration) {
    hitStopId += 1;
    const mine = hitStopId;
    hitStopLeft = Math.max(hitStopLeft, duration);
    // The restore happens in frame(), driven by real time, so a second
    // hit-stop landing inside the first cannot cut it short.
    return mine;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      particles.push({
        x, y,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: 0.5 + Math.random() * 0.5, age: 0,
        size: 2 + Math.random() * 3, color,
      });
    }
  }

  function pop(x, y, text, color) {
    // Pops rise 34 px/s and live 1.1 s, so a pop spawned a line above a
    // nameplate only ever moves further away from the text below it.
    pops.push({ x, y, text, color, age: 0, life: 1.1 });
  }

  /**
   * Advance the juice by one frame. `dt` is scaled game time (0 during a
   * hit-stop), `realDt` is wall time, so the shake keeps decaying while
   * the world is frozen. Returns the camera offset for this frame.
   */
  function frame(dt, realDt) {
    time += realDt;
    if (hitStopLeft > 0) hitStopLeft = Math.max(0, hitStopLeft - realDt);
    if (trauma > 0) {
      trauma = Math.max(0, trauma - JUICE.shakeDecay * realDt);
    }
    const shake = trauma * trauma;
    const offset = {
      x: JUICE.shakeMaxOffset * shake * Math.sin(time * 47.3),
      y: JUICE.shakeMaxOffset * shake * Math.sin(time * 61.7),
    };
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      if (p.age >= p.life) particles.splice(i, 1);
    }
    for (let i = pops.length - 1; i >= 0; i -= 1) {
      const p = pops[i];
      p.age += realDt;
      p.y -= 34 * realDt;
      if (p.age >= p.life) pops.splice(i, 1);
    }
    return offset;
  }

  return {
    addTrauma,
    hitStop,
    burst,
    pop,
    frame,
    get frozen() { return hitStopLeft > 0; },
    particles,
    pops,
    /** Discovery bundle: medium tier — shake, a breath of hit-stop, a burst and a pop. */
    discovery(x, y, text, color, radius = 60) {
      addTrauma(JUICE.discoveryTrauma);
      hitStop(JUICE.discoveryHitStop);
      burst(x, y, color, 26, 260);
      burst(x, y, '#ffffff', 10, 140);
      // The pop floats above the site's nameplate instead of on it: the
      // name sits at radius + 22 above the centre and the kind line at
      // radius + 6, so the pop starts a full line clear of both and rises
      // from there. A fixed offset used to land the pop on top of the kind
      // line ("+N He-3" over "Ice rings" / "Signal anomaly").
      pop(x, y - radius - 55, text, color);
    },
    /** Scan bundle: small tier — a light shake and a ring the renderer draws. */
    scan() {
      addTrauma(JUICE.scanTrauma);
    },
  };
}
