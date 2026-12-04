// STELLAR DRIFT's rules and state, with no drawing and no browser in it:
// the ship's thrust-and-drift flight, the seven sites, fuel as the game's
// gamble, the scan that answers, and the discovery log. step() advances one
// fixed step and returns what happened as bit flags, so the caller can add
// juice and sound without the world knowing about screens or speakers.
// Nothing here allocates after createWorld returns.
import { FUEL, MISSION, SCAN, SHIP, SITES, WORLD } from './config.js';

export const EVENT_DISCOVER = 1;
export const EVENT_SCAN = 2;
export const EVENT_WIN = 4;
export const EVENT_LOST = 8;
export const EVENT_FUEL_LOW = 16;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld() {
  const ship = {
    x: WORLD.width / 2, y: WORLD.height / 2,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    thrusting: false,
  };
  const sites = SITES.map((site) => ({
    ...site, discovered: false, revealed: false, flash: 0,
  }));
  const log = [];
  const state = {
    ship, sites, log,
    fuel: FUEL.start,
    helium: 0, relic: 0, data: 0,
    discovered: 0,
    elapsed: 0,
    scanCooldown: 0,
    scan: null, // { x, y, radius, target } while a ping is expanding
    status: 'playing', // 'playing' | 'won' | 'lost'
    endReason: '',
    fuelWarned: false,
  };

  function reset() {
    ship.x = WORLD.width / 2;
    ship.y = WORLD.height / 2;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    for (const site of sites) {
      site.discovered = false;
      site.revealed = false;
      site.flash = 0;
    }
    log.length = 0;
    state.fuel = FUEL.start;
    state.helium = 0;
    state.relic = 0;
    state.data = 0;
    state.discovered = 0;
    state.elapsed = 0;
    state.scanCooldown = 0;
    state.scan = null;
    state.status = 'playing';
    state.endReason = '';
    state.fuelWarned = false;
    log.push('MISSION — chart all 7 sites. Bring home 30 He-3. Fuel is finite.');
    log.push('TIP — press E to scan. A ping reveals the nearest unknown site.');
  }

  function discover(site) {
    site.discovered = true;
    site.flash = 1;
    state.discovered += 1;
    state.helium += site.helium;
    state.relic += site.relic;
    state.data += site.data;
    state.fuel = Math.min(FUEL.max, state.fuel + FUEL.salvageOnDiscovery);
    log.push(site.log);
    log.push(`+${site.helium} He-3 · fuel +${FUEL.salvageOnDiscovery} · ${state.discovered}/7`);
    if (log.length > 7) log.splice(0, log.length - 7);
  }

  /** Fire a scan ping from the ship. Returns true when a ping went out. */
  function fireScan() {
    if (state.status !== 'playing') return false;
    if (state.scanCooldown > 0 || state.fuel < FUEL.scanCost) return false;
    state.fuel -= FUEL.scanCost;
    state.scanCooldown = SCAN.cooldown;
    let target = null;
    let nearest = Infinity;
    for (const site of sites) {
      if (site.discovered) continue;
      const d = distance(ship.x, ship.y, site.x, site.y);
      if (d < nearest) {
        nearest = d;
        target = site;
      }
    }
    if (target !== null && nearest <= SCAN.reach) {
      target.revealed = true;
      log.push(`SCAN — signal at ${target.name}, ${Math.round(nearest)} km out. Bearing locked.`);
      if (log.length > 7) log.splice(0, log.length - 7);
    } else {
      log.push('SCAN — nothing in reach. The dark stays dark.');
      if (log.length > 7) log.splice(0, log.length - 7);
    }
    state.scan = { x: ship.x, y: ship.y, radius: 0, target };
    return true;
  }

  /**
   * One fixed step. `steer` is -1, 0 or 1; `thrust` and `brake` are held
   * keys; `scanPressed` is this frame's scan edge. The ship keeps the
   * velocity it earned — drift is the game, not a bug.
   */
  function step(dt, steer, thrust, brake, scanPressed) {
    if (state.status !== 'playing') return 0;
    let events = 0;
    state.elapsed += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;

    ship.angle += steer * SHIP.turnRate * dt;
    ship.thrusting = false;
    if (thrust && state.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      state.fuel = Math.max(0, state.fuel - FUEL.burnPerSecond * dt);
      ship.thrusting = true;
    }
    if (brake) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 0) {
        const cut = Math.min(speed, SHIP.brake * dt);
        ship.vx -= (ship.vx / speed) * cut;
        ship.vy -= (ship.vy / speed) * cut;
      }
    }
    // Gentle drag so the ship settles instead of drifting forever, and a
    // soft cap so speed stays readable on screen.
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The map has edges: bounce softly instead of letting the ship leave.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    if (scanPressed && fireScan()) events |= EVENT_SCAN;

    // The expanding ping, and the sites it passes over lighting up.
    if (state.scan !== null) {
      state.scan.radius += SCAN.ringSpeed * dt;
      if (state.scan.radius >= SCAN.ringMax) state.scan = null;
    }

    // A site close enough shows itself even without a scan; reaching one
    // discovers it. A discovery flash decays for the renderer.
    for (const site of sites) {
      if (site.flash > 0) site.flash = Math.max(0, site.flash - dt * 1.4);
      const d = distance(ship.x, ship.y, site.x, site.y);
      if (!site.discovered && d <= SCAN.revealRadius) site.revealed = true;
      if (!site.discovered && d <= site.radius + SHIP.radius + 6) {
        discover(site);
        events |= EVENT_DISCOVER;
      }
    }

    // Fuel is the fail state: empty tank, drifting, mission over — unless
    // the chart is already complete, which wins first.
    if (state.discovered === sites.length && state.helium >= MISSION.heliumTarget) {
      state.status = 'won';
      state.endReason = `CHART COMPLETE — all 7 sites, ${state.helium} He-3 aboard.`;
      events |= EVENT_WIN;
    } else if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12) {
      state.status = 'lost';
      state.endReason = 'OUT OF FUEL — adrift in the dark. The chart stays unfinished.';
      events |= EVENT_LOST;
    } else if (state.fuel <= 20 && !state.fuelWarned) {
      state.fuelWarned = true;
      log.push('WARNING — fuel below 20. Every burn is a decision now.');
      if (log.length > 7) log.splice(0, log.length - 7);
      events |= EVENT_FUEL_LOW;
    }
    return events;
  }

  reset();
  return { state, reset, step, fireScan };
}
