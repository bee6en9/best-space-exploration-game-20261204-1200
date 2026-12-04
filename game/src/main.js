// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), juice
// runs on real time so a hit-stop never freezes the shake off-centre, and
// the renderer paints what is there. The game moves between five screens:
// title, play, paused, mission failed and chart complete.
//
// ?seed=N fixes the starfield. ?shot=cover|flight|scan|discovery (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot. Staged scenes play the
// real rules forward from a fresh world; each one picks the moment that
// shows its subject best (see shots.js), so a screenshot is a frame a real
// run could produce, not a composite.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_DISCOVER, EVENT_FUEL_LOW, EVENT_LOST, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN, createInput } from './input.js';
import { createFeel } from './feel.js';
import { createAudio } from './audio.js';
import { createRenderer, SCAN_BUTTON, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas, seed);
const feel = createFeel();
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best haul then lasts this visit only.
  }
}

function runShot(name) {
  // Size the canvas bitmap to the window first: without this the canvas
  // stays at its 300x150 default and the browser stretches it, blurring
  // every line of the HUD.
  renderer.resize();
  const scene = stageShot(name, world, feel);
  // Let the juice run a breath (0.3 s) so discovery bursts have spread
  // into clouds instead of sitting frozen as one white dot on the planet,
  // and number pops have risen clear of the ship.
  feel.frame(0.3, 0.3);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, feel, 1.2, { x: 0, y: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  input.setScanHitTest((clientX, clientY) => {
    const point = renderer.toLogical(clientX, clientY);
    return (
      point.x >= SCAN_BUTTON.x && point.x <= SCAN_BUTTON.x + SCAN_BUTTON.width &&
      point.y >= SCAN_BUTTON.y && point.y <= SCAN_BUTTON.y + SCAN_BUTTON.height
    );
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Flying. Chart all 7 sites. Bring home 30 Helium-3.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WON : SCREEN_OVER;
    if (world.state.helium > best) {
      best = world.state.helium;
      saveBest(best);
    }
    announce(won ? `Chart complete. ${world.state.helium} Helium-3 aboard.` : `Mission failed. ${world.state.endReason}`);
  }

  function handleEvents(events) {
    if (events & EVENT_DISCOVER) {
      for (const site of world.state.sites) {
        if (site.discovered && site.flash > 0.9) {
          // The radius goes along so the "+N He-3" pop clears the site's
          // nameplate instead of landing on its kind line.
          feel.discovery(site.x, site.y, `+${site.helium} He-3`, site.color, site.radius);
        }
      }
      audio.discover();
    }
    if (events & EVENT_SCAN) {
      feel.scan();
      audio.scan();
    }
    if (events & EVENT_FUEL_LOW) audio.warn();
    if (events & EVENT_WIN) {
      audio.win();
      endGame(true);
    }
    if (events & EVENT_LOST) {
      audio.lose();
      endGame(false);
    }
  }

  function handleActions(actions) {
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WON)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrustStop();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
  }

  function step(scanPressed) {
    const shipScreen = renderer.shipScreen(world.state);
    const steer = input.steerAngle(world.state.ship.angle, shipScreen);
    const thrust = input.thrusting();
    const brake = input.braking();
    const scan = scanPressed || input.takeScanClick();
    const events = world.step(STEP, steer, thrust, brake, scan);
    if (thrust && world.state.ship.thrusting) audio.thrustStart();
    else audio.thrustStop();
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const realDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += realDt;
    // Actions are read once per frame: the scan edge goes to the first
    // world step, the rest to the screen state machine.
    const actions = input.takeActions();
    handleActions(actions);
    // During a hit-stop the world holds still for a breath while the juice
    // keeps decaying on real time.
    const offset = feel.frame(feel.frozen ? 0 : realDt, realDt);
    if (screen === SCREEN_PLAY && !feel.frozen) {
      accumulator += realDt;
      let firstStep = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(firstStep && Boolean(actions & ACTION_SCAN));
        firstStep = false;
        accumulator -= STEP;
        if (world.state.status !== 'playing') break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, feel, time, offset);
  }

  function resize() {
    renderer.resize();
  }
  window.addEventListener('resize', resize);
  resize();

  // Leaving the tab pauses a running game rather than letting fuel burn unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrustStop();
      announce('Paused.');
    }
  });

  announce('Stellar Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
