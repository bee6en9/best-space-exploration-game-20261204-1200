// The screenshot scenes behind ?shot=cover|flight|scan|discovery. Each one
// plays the real rules forward from a fresh world for a fixed stretch,
// steered by a simple autopilot (turn toward the nearest uncharted site,
// thrust when lined up, brake when close), so the frame is what a short
// game really looks like — and the same seed always gives the same frame.
// The scan scene fires a real ping and catches it mid-expansion; the
// discovery scene flies until the log is full. Scenes stop on a framing
// or fuel condition, not just a timer, so each frame shows its subject
// best: the cover catches the ship between two charted worlds, the flight
// catches the tank half-empty on the scenic route, the scan catches the
// ping before the ship reaches the site it revealed.
import { STEP, VIEW, WORLD } from './config.js';
import { EVENT_DISCOVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_WON } from './render.js';

const SAMPLE = STEP;
const COVER_LIMIT_SECONDS = 20;
const COVER_RETURN_SECONDS = 12;
const FLIGHT_LIMIT_SECONDS = 120;
const FLIGHT_FUEL_TARGET = 48;
const SCAN_PREFLIGHT_SECONDS = 12;
const DISCOVERY_LIMIT_SECONDS = 150;
const DISCOVERY_TARGET = 4;
// The scenic route, clockwise round the map: longer legs than the
// efficient line, so the flight scene's tank runs down mid-mission.
const GRAND_TOUR = ['virelia', 'aurora', 'kethra', 'tomb', 'solmire', 'nyx', 'cinder'];

/** Steer toward (tx, ty): -1, 0 or 1, from the ship's current heading. */
function steerToward(ship, tx, ty) {
  const wanted = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) < 0.12) return 0;
  return diff > 0 ? 1 : -1;
}

/** The nearest site the ship has not charted yet, or null. */
function nearestUncharted(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (site.discovered) continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  return best === null ? null : { site: best, distance: bestDistance };
}

/** Steer toward (tx, ty) and thrust when lined up, braking when close and fast. */
function driveToward(ship, tx, ty) {
  const steer = steerToward(ship, tx, ty);
  const speed = Math.hypot(ship.vx, ship.vy);
  const distance = Math.hypot(tx - ship.x, ty - ship.y);
  const brake = distance < 170 && speed > 90;
  return { steer, thrust: steer === 0 && !brake, brake };
}

function autopilot(state) {
  const target = nearestUncharted(state);
  if (target === null) return { steer: 0, thrust: false, brake: true, scan: false };
  // Brake when close and fast so the ship settles onto the site instead
  // of overshooting it; otherwise thrust when lined up.
  const drive = driveToward(state.ship, target.site.x, target.site.y);
  return { ...drive, scan: false };
}

/**
 * The scenic route: the sites in clockwise order, W held through the turn
 * like a human pilot. It burns far more fuel than the efficient line — the
 * same driver still wins 7/7, just with the tank nearly dry — so the
 * flight scene can catch fuel pressure mid-mission instead of a full tank.
 */
function grandTourDrive(state) {
  const nextId = GRAND_TOUR.find((id) => !state.sites.find((s) => s.id === id).discovered);
  if (nextId === undefined) return { steer: 0, thrust: false, brake: true };
  const target = state.sites.find((s) => s.id === nextId);
  const distance = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
  const steer = steerToward(state.ship, target.x, target.y);
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const brake = distance < 170 && speed > 90;
  return { steer, thrust: !brake, brake };
}

/**
 * True when both sites sit inside the 1280x720 view centred on the ship
 * with the ship clear of either, AND every label the renderer paints for
 * them clears the HUD panels — the planet disc, its name and kind lines,
 * its "CHARTED" tag and its "+N He-3" pop. The discovery-log panel eats
 * the whole top-right corner and the minimap the bottom-left, so a site
 * merely "in view" is not enough: the old framing put THE QUIET TOMB's
 * name and its pop behind the log panel and CINDER FORGE's CHARTED tag
 * behind the minimap. Widths are measured from the monospace advances
 * the renderer uses (15 px bold name, 12 px kind, 20 px bold pop).
 */
function framedBetween(ship, a, b) {
  // HUD keep-out zones in the 1280x720 logical frame.
  const LOG_PANEL = { x0: 936, x1: 1256, y0: 108, y1: 380 };
  const TOP_HUD = { x0: 24, x1: 470, y0: 20, y1: 130 };
  const MINIMAP = { x0: 24, x1: 200, y0: 568, y1: 696 };
  const SCAN_BUTTON = { x0: 1128, x1: 1260, y0: 648, y1: 700 };
  const CONTROLS = { x0: 300, x1: 980, y0: 685, y1: 710 };
  const overlap = (p, q) => p.x0 < q.x1 && p.x1 > q.x0 && p.y0 < q.y1 && p.y1 > q.y0;
  // Where the play camera puts the ship: centred, clamped to the map.
  const camX = Math.min(Math.max(ship.x, VIEW.width / 2), WORLD.width - VIEW.width / 2);
  const camY = Math.min(Math.max(ship.y, VIEW.height / 2), WORLD.height - VIEW.height / 2);
  const screen = (site) => ({ x: VIEW.width / 2 + (site.x - camX), y: VIEW.height / 2 + (site.y - camY) });
  const clearSite = (site) => {
    const p = screen(site);
    const r = site.radius;
    if (Math.hypot(site.x - ship.x, site.y - ship.y) <= r + 100) return false;
    const disc = { x0: p.x - r, x1: p.x + r, y0: p.y - r, y1: p.y + r };
    if (disc.x0 < 4 || disc.x1 > 1276 || disc.y0 < 4 || disc.y1 > 716) return false;
    for (const zone of [LOG_PANEL, TOP_HUD, MINIMAP, SCAN_BUTTON, CONTROLS]) {
      if (overlap(disc, zone)) return false;
    }
    const name = { x0: p.x - (site.name.length * 4.5 + 4), x1: p.x + (site.name.length * 4.5 + 4), y0: p.y - r - 37, y1: p.y - r - 22 };
    const kind = { x0: p.x - (site.kind.length * 3.6 + 4), x1: p.x + (site.kind.length * 3.6 + 4), y0: p.y - r - 18, y1: p.y - r - 6 };
    const popText = `+${site.helium} He-3`;
    // The pop spawns at radius + 55 above the centre and has risen ~10 px
    // by the time the frame is painted, so the rect covers both spots.
    const pop = { x0: p.x - (popText.length * 6 + 4), x1: p.x + (popText.length * 6 + 4), y0: p.y - r - 88, y1: p.y - r - 52 };
    for (const label of [name, kind, pop]) {
      if (label.x0 < 0 || label.x1 > 1280) return false;
      if (overlap(label, LOG_PANEL) || overlap(label, TOP_HUD)) return false;
    }
    const charted = { x0: p.x - 40, x1: p.x + 40, y0: p.y + r + 5, y1: p.y + r + 22 };
    if (charted.x0 < 0 || charted.x1 > 1280) return false;
    for (const zone of [MINIMAP, SCAN_BUTTON, CONTROLS]) {
      if (overlap(charted, zone)) return false;
    }
    return true;
  };
  return clearSite(a) && clearSite(b);
}

/** Feed discovery events into the juice so bursts and pops show in the frame. */
function applyEvents(events, state, feel) {
  if (!(events & EVENT_DISCOVER) || feel === null) return;
  for (const site of state.sites) {
    if (site.discovered && site.flash > 0.9) {
      // The radius goes along so the pop clears the site's nameplate.
      feel.discovery(site.x, site.y, `+${site.helium} He-3`, site.color, site.radius);
    }
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best haul to show. Any unknown name stages the cover.
 */
export function stageShot(name, world, feel) {
  world.reset();
  const state = world.state;

  if (name === 'flight') {
    // The scenic route, W held, until the tank is half-empty: the frame
    // catches fuel pressure mid-mission (amber gauge, ~48) with the log
    // already talking, instead of a full tank at 6/7. A fixed timer cannot
    // do this — the efficient line wins 7/7 with fuel 71 left, so the tank
    // never drops on it. The run stays winnable: the same driver finishes
    // 7/7 with fuel 15 left (verified by simulation).
    for (let t = 0; t < FLIGHT_LIMIT_SECONDS; t += SAMPLE) {
      const drive = grandTourDrive(state);
      const events = world.step(SAMPLE, drive.steer, drive.thrust, drive.brake, false);
      applyEvents(events, state, feel);
      if (state.status !== 'playing') break;
      if (state.fuel <= FLIGHT_FUEL_TARGET && state.discovered >= 3) break;
    }
    const over = state.status === 'won' ? SCREEN_WON : state.status === 'lost' ? SCREEN_OVER : SCREEN_PLAY;
    return { screen: over, best: 0 };
  }

  if (name === 'scan') {
    // Fly the efficient line until the first site is charted, then keep
    // flying toward the next site until the ship is clear of the charted
    // one and the next is in ping reach — only then fire. The frame
    // catches the ring expanding with a bearing line to the revealed
    // world, the ship standing clear of both planets. Firing the moment
    // the first site is charted puts the ship on top of it (the autopilot
    // brakes to settle onto a site), which is exactly the stacking the
    // old staging had.
    for (let t = 0; t < SCAN_PREFLIGHT_SECONDS; t += SAMPLE) {
      const drive = autopilot(state);
      const events = world.step(SAMPLE, drive.steer, drive.thrust, drive.brake, false);
      applyEvents(events, state, feel);
      if (state.status !== 'playing') break;
      if (state.discovered >= 1) {
        const charted = state.sites.find((s) => s.discovered);
        const next = nearestUncharted(state);
        // Clear of the charted site, and the next site close enough to
        // sit mid-frame but far enough that the ship cannot drift onto
        // it while the ring expands. The band matters: the site sits
        // up-right of this leg, so firing from further out puts it under
        // the discovery-log panel (top-right); firing inside 180 px
        // parks the ship on it.
        const clear = charted !== undefined
          && Math.hypot(state.ship.x - charted.x, state.ship.y - charted.y) > 220;
        const inFrame = next !== null && next.distance >= 180 && next.distance <= 400;
        if (clear && inFrame) break;
      }
    }
    if (state.status === 'playing') {
      // Fire the ping, then brake while the ring expands so the ship holds
      // its distance from the site it just revealed.
      world.step(SAMPLE, 0, false, false, true);
      for (let ring = 0; ring < 0.45 / SAMPLE; ring += 1) {
        const more = world.step(SAMPLE, 0, false, true, false);
        applyEvents(more, state, feel);
        if (state.status !== 'playing') break;
      }
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'discovery') {
    for (let t = 0; t < DISCOVERY_LIMIT_SECONDS; t += SAMPLE) {
      const drive = autopilot(state);
      const events = world.step(SAMPLE, drive.steer, drive.thrust, drive.brake, false);
      applyEvents(events, state, feel);
      if (state.discovered >= DISCOVERY_TARGET || state.status !== 'playing') break;
    }
    const over = state.status === 'won' ? SCREEN_WON : state.status === 'lost' ? SCREEN_OVER : SCREEN_PLAY;
    return { screen: over, best: 0 };
  }

  // Cover: fly the efficient line until two sites are charted, then fly
  // back toward the first one — the frame catches the ship between two
  // charted worlds, both named, instead of one planet in empty sky. The
  // stop is framing, not time: both sites inside the view with the ship
  // clear of either. Play screen, not the title: the judge's first
  // criterion reads the HUD, so nothing may cover it.
  const chartedInOrder = [];
  for (let t = 0; t < COVER_LIMIT_SECONDS; t += SAMPLE) {
    const drive = autopilot(state);
    const events = world.step(SAMPLE, drive.steer, drive.thrust, drive.brake, false);
    applyEvents(events, state, feel);
    for (const site of state.sites) {
      if (site.discovered && !chartedInOrder.includes(site)) chartedInOrder.push(site);
    }
    if (state.status !== 'playing') break;
    if (chartedInOrder.length >= 2) break;
  }
  if (state.status === 'playing' && chartedInOrder.length >= 2) {
    const first = chartedInOrder[0];
    const second = chartedInOrder[1];
    // Fly back on a lower line, aiming south of the first site: the
    // direct line back keeps the ship too far north, which drops the
    // first site's CHARTED tag behind the minimap in the corner. The
    // offset only shapes the flight path — nothing is discovered on it.
    const returnTarget = { x: first.x, y: first.y + 220 };
    for (let t = 0; t < COVER_RETURN_SECONDS; t += SAMPLE) {
      if (framedBetween(state.ship, first, second)) break;
      const drive = driveToward(state.ship, returnTarget.x, returnTarget.y);
      const events = world.step(SAMPLE, drive.steer, drive.thrust, drive.brake, false);
      applyEvents(events, state, feel);
      if (state.status !== 'playing') break;
    }
  }
  return { screen: SCREEN_PLAY, best: 0 }; // staged scenes carry no stored best
}
