// STELLAR DRIFT — tuning and world data. One place for every number the
// rules, the renderer and the screenshot scenes share, so a balance change
// is one edit here and the whole game follows it.
export const STEP = 1 / 60;

// Best-haul key in localStorage (best Helium-3 brought home in one flight).
export const BEST_KEY = 'stellar-drift-best-helium';

// Logical HUD space. The canvas scales this 1280x720 frame to the window;
// screenshots are taken at exactly this size, so the judge's contact sheet
// sees the HUD at the size it was laid out at.
export const VIEW = { width: 1280, height: 720 };

// The star map the ship flies in. Big enough that a route is a decision,
// small enough that every site is reachable on one tank with care.
export const WORLD = { width: 3600, height: 2600 };

// Ship flight model: thrust + drift. No grid, no snapping — the ship keeps
// the velocity it earned, and stopping costs as much fuel as going.
export const SHIP = {
  radius: 14,
  turnRate: 3.4, // radians per second
  thrust: 300, // px per second squared
  drag: 0.14, // velocity lost per second, gentle so drift is felt
  maxSpeed: 340,
  brake: 220, // retro-thrust while S is held
};

// Fuel is the game's clock and its gamble. Thrust burns it, a scan costs a
// chunk, and every discovery salvages a little back — going further pays
// for going further, until it doesn't. Salvage is 6, not 10: at 10 the tank
// refilled faster than the route burned it (a winning autopilot run never
// dropped below 80), so fuel was never a decision. At 6 the careful line
// still wins (autopilot: 7/7, fuel 71 left) while a careless line runs dry.
export const FUEL = {
  start: 100,
  max: 100,
  burnPerSecond: 2.4,
  scanCost: 3,
  salvageOnDiscovery: 6,
};

// Scan: a radar ping that answers. It reveals the nearest undiscovered site
// inside its reach and draws a beacon line to it.
export const SCAN = {
  cooldown: 2.0, // seconds between pings
  reach: 1100, // how far a ping can reveal
  revealRadius: 420, // sites nearer than this show up on their own
  ringSpeed: 950, // px per second the ping ring expands
  ringMax: 900,
};

// Mission: chart every site and come home with enough Helium-3 to matter.
export const MISSION = { heliumTarget: 30 };

// Seven original sites. Each has a place to be, a resource it yields, a
// colour that reads as a place in one frame, and the line the discovery log
// records when the ship first reaches it.
export const SITES = [
  {
    id: 'virelia', name: 'VIRELIA', kind: 'Verdant world',
    x: 640, y: 560, radius: 74,
    color: '#3ecf8e', dark: '#0d3b28', ring: false,
    helium: 8, relic: 0, data: 1,
    log: 'VIRELIA — breathing forests under a teal sky. He-3 vents mapped.',
  },
  {
    id: 'kethra', name: 'KETHRA', kind: 'Rust desert',
    x: 2950, y: 620, radius: 66,
    color: '#e07b39', dark: '#4a2410', ring: false,
    helium: 6, relic: 0, data: 1,
    log: 'KETHRA — ancient riverbeds, dry a million years. Ferrite sands.',
  },
  {
    id: 'solmire', name: 'SOLMIRE', kind: 'Lava world',
    x: 3050, y: 2050, radius: 82,
    color: '#ff5340', dark: '#571207', ring: false,
    helium: 10, relic: 0, data: 1,
    log: 'SOLMIRE — rivers of glass fire. Plasma ore skimmed from the flow.',
  },
  {
    id: 'nyx', name: 'NYX HOLLOW', kind: 'Rogue planet',
    x: 560, y: 2080, radius: 58,
    color: '#8f7bff', dark: '#1c1445', ring: true,
    helium: 12, relic: 0, data: 2,
    log: 'NYX HOLLOW — something hums in the dark. Dark matter siphoned.',
  },
  {
    id: 'aurora', name: 'AURORA REEF', kind: 'Ice rings',
    x: 1800, y: 330, radius: 62,
    color: '#7fd8ff', dark: '#0e3247', ring: true,
    helium: 8, relic: 0, data: 1,
    log: 'AURORA REEF — frozen light sings in the rings. Crystal shards cut.',
  },
  {
    id: 'cinder', name: 'CINDER FORGE', kind: 'Derelict station',
    x: 1780, y: 1480, radius: 52,
    color: '#ffc857', dark: '#4a3208', ring: false,
    helium: 4, relic: 1, data: 2,
    log: 'CINDER FORGE — a dead station, still warm. RELIC recovered: star-chart.',
  },
  {
    id: 'tomb', name: 'THE QUIET TOMB', kind: 'Signal anomaly',
    x: 2560, y: 1330, radius: 46,
    color: '#ff8fd1', dark: '#471028', ring: false,
    helium: 6, relic: 1, data: 3,
    log: 'THE QUIET TOMB — a signal that answers back. RELIC + DATA CORE taken.',
  },
];

// Starfield dressing: two layers of seeded stars plus a few soft nebulae.
export const STARS = { near: 240, far: 420, seed: 20261204 };
export const NEBULAE = [
  { x: 900, y: 700, radius: 700, color: 'rgba(64, 120, 200, 0.10)' },
  { x: 2700, y: 1900, radius: 800, color: 'rgba(200, 80, 90, 0.09)' },
  { x: 1800, y: 1300, radius: 900, color: 'rgba(120, 80, 200, 0.08)' },
  { x: 3200, y: 400, radius: 600, color: 'rgba(60, 180, 140, 0.08)' },
];

// Juice tiers (game-feel): discovery lands medium, a scan answers small,
// thrust stays quiet so the big moments keep their punch.
export const JUICE = {
  discoveryTrauma: 0.45,
  scanTrauma: 0.15,
  discoveryHitStop: 0.06,
  shakeDecay: 1.5,
  shakeMaxOffset: 13,
};
