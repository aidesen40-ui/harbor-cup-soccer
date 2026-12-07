// Harbor Cup Soccer — tuning table.
//
// One place for every number the match uses: the arena, the teams, the
// physics and the clock. The world, the painter and the input all read
// from here, so a balance change is a one-line edit.
export const TUNE = {
  // The drawing surface. The game is laid out for exactly this size;
  // the page stretches the canvas to the window.
  view: { w: 1280, h: 800 },
  // Scoreboard strip across the top of the canvas.
  hud: { h: 58 },
  // The pitch, in canvas pixels. Goals sit on the left and right edges.
  pitch: { x0: 42, y0: 80, x1: 1238, y1: 760 },
  // Goal mouth (vertical span, centred on the pitch middle) and how
  // deep the net is, plus the crossbar height a shot must stay under.
  goal: { mouth: 176, depth: 36, bar: 55 },
  ball: {
    r: 9,
    drag: 1.35, // exponential damping per second while rolling
    airDrag: 0.12, // damping while airborne
    stop: 8, // below this speed the ball is at rest
    gravity: 900, // px/s^2 pulling a lofted ball back down
  },
  player: {
    r: 14,
    accel: 1650, // px/s^2
    top: 252, // px/s top speed
    sprintBoost: 1.42,
    staminaDrain: 0.38, // per second while sprinting
    staminaRegen: 0.22, // per second while resting
    tackleSeconds: 0.32, // press time on the carrier to win the ball
  },
  pass: { speed: 540, lead: 0.32, settle: 0.18 },
  shot: { speed: 780, loft: 250, near: 390 },
  // A real 120-second match, shown on the board as a 90-minute clock.
  matchSeconds: 120,
  displayMinutes: 90,
  goalPause: 2.6, // seconds the GOAL! banner stays up
  teams: [
    {
      name: 'Ember Foxes',
      short: 'FOX',
      color: '#f97316',
      dark: '#c2410c',
      keeper: '#eab308',
      attacks: 1, // attacks the right-hand goal (+x)
    },
    {
      name: 'Harbor Seals',
      short: 'SEA',
      color: '#3b82f6',
      dark: '#1d4ed8',
      keeper: '#22d3ee',
      attacks: -1, // attacks the left-hand goal (-x)
    },
  ],
};
