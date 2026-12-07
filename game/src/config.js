// Harbor Cup Soccer — tuning knobs and colours, all in one module.
// The match is simulated on a fixed 1280x720 logical pitch and the canvas
// scales to the window, so nothing here depends on the display size.

export const FIELD = { width: 1280, height: 720 };

/** Pitch rectangle, logical pixels. */
export const PITCH = { x: 90, y: 90, w: 1100, h: 540 };

/** Goal mouth height, net depth behind the line, and the height a shot
 *  must stay under to count (anything higher hits the crossbar). */
export const GOAL = { mouth: 180, depth: 30, crossbarZ: 55 };

/** Fixed simulation step (seconds) — 60 updates per second, display-rate independent. */
export const STEP = 1 / 60;

/** Real seconds in a match; the scoreboard shows it stretched to 90 minutes. */
export const MATCH_SECONDS = 120;

/** How long a goal celebration holds play, and the kick-off pause after it. */
export const CELEBRATE_SECONDS = 1.8;
export const KICKOFF_SECONDS = 0.9;

export const PLAYER = {
  radius: 13,
  gkRadius: 15,
  /** Outfield cruising speed; sprinting is quicker but burns stamina. */
  speed: 235,
  sprintSpeed: 325,
  gkSpeed: 245,
  /** A ball carrier runs a little slower than a free runner. */
  dribbleFactor: 0.86,
  /** Seconds a defender must stay glued to the carrier to win the ball. */
  stealSeconds: 0.32,
  /** How close the defender must be for the wrestle to start. */
  stealRadius: 24,
  /** Seconds after a pass or a steal before a player may control the ball again. */
  controlCooldown: 0.18,
};

export const BALL = {
  radius: 8,
  passSpeed: 540,
  shootSpeed: 730,
  /** A shot's initial upward speed; gravity pulls it back to the grass. */
  shootLift: 300,
  gravity: 950,
  /** Friction while rolling, and drag while airborne, per second. */
  groundFriction: 1.5,
  airDrag: 0.25,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 24,
  regen: 13,
  /** Sprinting locks out below this until stamina climbs back past the floor. */
  floor: 14,
};

/** AI: how often it rethinks (seconds), shooting distance, and how close a
 *  presser must be before the carrier looks for a pass. */
export const AI = { think: 0.12, shootRange: 210, passWhenPressed: 34 };

export const TEAMS = [
  {
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#e8590c',
    kitDark: '#a83f05',
    trim: '#ffd8a8',
    attack: 1, // attacks the right-hand goal
  },
  {
    name: 'Harbor Seals',
    short: 'SEA',
    kit: '#1971c2',
    kitDark: '#0d4a85',
    trim: '#a5d8ff',
    attack: -1, // attacks the left-hand goal
  },
];

 /** Kick-off spots as pitch fractions, for the team attacking right;
  *  the other team mirrors them. */
export const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.5 },
  { role: 'DF', fx: 0.22, fy: 0.28 },
  { role: 'MF', fx: 0.36, fy: 0.72 },
  { role: 'FW', fx: 0.48, fy: 0.46 },
];

export const PALETTE = {
  backdrop: '#0c2417',
  stand: '#123522',
  stripeA: '#2f9e44',
  stripeB: '#2b8a3e',
  line: 'rgba(255,255,255,0.92)',
  net: 'rgba(255,255,255,0.85)',
  post: '#f8f9fa',
  ball: '#f8f9fa',
  ballMark: '#212529',
  panel: 'rgba(12,20,14,0.82)',
  text: '#f1f3f5',
  muted: '#adb5bd',
  gold: '#ffd43b',
};

/** Crowd dot colours, dealt to seats at boot. */
export const CROWD_COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#da77f2', '#f8f9fa', '#e599f7'];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Local-storage key for the best Foxes margin (this browser only). */
export const BEST_KEY = 'harbor-cup.best';
