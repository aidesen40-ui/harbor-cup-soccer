// The match itself: players, ball, possession, tackling, passing,
// shooting, goals and the clock. No drawing and no DOM here — the same
// module runs in the browser and in a headless test. One fixed step (STEP)
// advances everything; the caller feeds the human player's input, or null
// to let the AI run both sides (attract mode, and the screenshot scenes).

import {
  AI,
  BALL,
  FORMATION,
  GOAL,
  MATCH_SECONDS,
  CELEBRATE_SECONDS,
  KICKOFF_SECONDS,
  PITCH,
  PLAYER,
  STAMINA,
  STEP,
  TEAMS,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICKOFF = 4;

const GOAL_CY = PITCH.y + PITCH.h / 2;
const MOUTH_TOP = GOAL_CY - GOAL.mouth / 2;
const MOUTH_BOTTOM = GOAL_CY + GOAL.mouth / 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** X of the goal line a team defends, and the one it attacks. */
export function goalLineX(team) {
  return TEAMS[team].attack === 1 ? PITCH.x : PITCH.x + PITCH.w;
}
export function attackGoalX(team) {
  return TEAMS[team].attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
}
export function mouthRange() {
  return { top: MOUTH_TOP, bottom: MOUTH_BOTTOM, cy: GOAL_CY };
}

/** The clock reads as a 90-minute match: 120 real seconds run 00:00 to 90:00. */
export function formatClock(clock) {
  const total = Math.min(90 * 60, Math.floor((clock / MATCH_SECONDS) * 90 * 60));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function homeSpot(player) {
  const spot = FORMATION[player.index];
  const attackingRight = TEAMS[player.team].attack === 1;
  return {
    x: PITCH.x + (attackingRight ? spot.fx : 1 - spot.fx) * PITCH.w,
    y: PITCH.y + (attackingRight ? spot.fy : 1 - spot.fy) * PITCH.h,
  };
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: 0, y: 0, z: 0, vz: 0, vx: 0, vy: 0, owner: null, trail: [] },
    score: [0, 0],
    clock: 0,
    phase: 'kickoff', // kickoff | play | celebrate | over
    phaseT: 0,
    banner: null, // { team, text } while a goal is being celebrated
    cheer: 0, // 0..1, how hard the crowd is bouncing
    controlled: 2, // players[] index of the human's Foxes outfielder
    kickoffTeam: 0,
    lastScorer: -1,
    aiTimer: 0,
  };

  function buildPlayers() {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let index = 0; index < 4; index += 1) {
        state.players.push({
          team,
          index,
          role: FORMATION[index].role,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          fx: TEAMS[team].attack,
          fy: 0,
          stamina: STAMINA.max,
          canSprint: true,
          controlCool: 0,
          stealPress: 0,
          target: { x: 0, y: 0 },
          wantPass: false,
          wantShoot: false,
          passPoint: null,
          sprinting: false,
        });
      }
    }
  }

  function placeKickoff(team) {
    for (const player of state.players) {
      const spot = homeSpot(player);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.fx = TEAMS[player.team].attack;
      player.fy = 0;
      player.stamina = STAMINA.max;
      player.canSprint = true;
      player.controlCool = 0;
      player.stealPress = 0;
      player.target = { x: spot.x, y: spot.y };
      player.wantPass = false;
      player.wantShoot = false;
      player.passPoint = null;
    }
    const kicker = state.players.find((p) => p.team === team && p.role === 'FW');
    kicker.x = PITCH.x + PITCH.w / 2 - TEAMS[team].attack * 34;
    kicker.y = GOAL_CY;
    // The kicker stands on the ball until the whistle, so it never teleports.
    kicker.target = { x: kicker.x, y: kicker.y };
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = GOAL_CY;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = kicker;
    state.ball.trail = [];
    state.controlled = state.players.indexOf(state.players.find((p) => p.team === 0 && p.role === 'FW'));
    state.phase = 'kickoff';
    state.phaseT = 0;
    state.banner = null;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = 0;
    state.kickoffTeam = 0;
    state.lastScorer = -1;
    state.cheer = 0;
    state.aiTimer = 0;
    buildPlayers();
    placeKickoff(0);
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastScorer = team;
    state.banner = { team, text: `${TEAMS[team].name} score!` };
    state.cheer = 1;
    state.phase = 'celebrate';
    state.phaseT = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
  }

  /** A goal staged for a screenshot: the same state a real goal leaves behind. */
  function forceGoal(team) {
    state.ball.x = attackGoalX(team);
    state.ball.y = GOAL_CY;
    state.ball.z = 0;
    state.ball.owner = null;
    goalScored(team);
  }

  function closestFoe(player, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const other of state.players) {
      if (other.team === player.team) continue;
      const d = distance(player.x, player.y, other.x, other.y);
      if (d < bestD) { bestD = d; best = other; }
    }
    return best;
  }

  /** The teammate furthest forward with the most room around them. */
  function openTeammate(player) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player) continue;
      const forward = (mate.x - player.x) * TEAMS[player.team].attack;
      const foe = closestFoe(mate, Infinity);
      const room = foe ? distance(mate.x, mate.y, foe.x, foe.y) : 400;
      const score = forward * 0.9 + Math.min(room, 260);
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    return best;
  }

  function passBall(from, point) {
    const dx = point.x - state.ball.x;
    const dy = point.y - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * BALL.passSpeed;
    state.ball.vy = (dy / len) * BALL.passSpeed;
    state.ball.vz = 0;
    state.ball.owner = null;
    from.controlCool = 0.25;
    from.wantPass = false;
  }

  function shootBall(from) {
    const gx = attackGoalX(from.team);
    // Aim inside the posts — but a rushed shot can drift wide and bounce
    // off the goal line instead of finding the net.
    const gy = GOAL_CY + (random() - 0.5) * (GOAL.mouth - 30);
    const dx = gx - state.ball.x;
    const dy = gy - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * BALL.shootSpeed;
    state.ball.vy = (dy / len) * BALL.shootSpeed;
    state.ball.vz = BALL.shootLift;
    state.ball.owner = null;
    from.controlCool = 0.3;
    from.wantShoot = false;
  }

  function think() {
    const ball = state.ball;
    const owner = ball.owner;
    for (const player of state.players) {
      player.wantPass = false;
      player.wantShoot = false;
      player.passPoint = null;
      const spot = homeSpot(player);
      const gx = attackGoalX(player.team);
      if (player.role === 'GK') {
        // Guard the line, tracking the ball; rush out for a loose ball
        // nearby, and dive at a shot flying toward the goal.
        const lineX = goalLineX(player.team) + (TEAMS[player.team].attack === 1 ? 26 : -26);
        player.target = { x: lineX, y: clamp(ball.y, MOUTH_TOP + 30, MOUTH_BOTTOM - 30) };
        if (!owner && distance(ball.x, ball.y, player.x, player.y) < 210) {
          player.target = { x: ball.x, y: ball.y };
        } else if (!owner && ball.vx * TEAMS[player.team].attack < 0 && distance(ball.x, ball.y, player.x, player.y) < 320) {
          // Meet the shot where it will be, not where it is.
          player.target = { x: ball.x + ball.vx * 0.18, y: ball.y + ball.vy * 0.18 };
        }
        continue;
      }
      if (owner === player) {
        // I have the ball: drive at goal, shoot in range, pass when pressed.
        const goalD = distance(ball.x, ball.y, gx, GOAL_CY);
        const presser = closestFoe(player, AI.passWhenPressed + 26);
        const inRange = goalD < AI.shootRange && Math.abs(ball.y - GOAL_CY) < 240;
        if (inRange && (goalD < 130 || random() < 0.45)) {
          player.wantShoot = true;
          player.target = { x: gx, y: GOAL_CY };
        } else if (presser && distance(player.x, player.y, presser.x, presser.y) < AI.passWhenPressed) {
          const mate = openTeammate(player);
          if (mate) {
            player.wantPass = true;
            player.passPoint = { x: mate.x + mate.vx * 0.25, y: mate.y + mate.vy * 0.25 };
          }
          player.target = { x: gx, y: GOAL_CY };
        } else if (random() < 0.22) {
          // Build-up: slip it to a team-mate further forward instead of forcing it.
          const mate = openTeammate(player);
          if (mate && (mate.x - player.x) * TEAMS[player.team].attack > 150) {
            player.wantPass = true;
            player.passPoint = { x: mate.x + mate.vx * 0.25, y: mate.y + mate.vy * 0.25 };
          }
          player.target = { x: gx, y: GOAL_CY };
        } else {
          // Dribble at goal, steering around the nearest defender.
          const foe = closestFoe(player, 220);
          let ty = GOAL_CY + (player.y - GOAL_CY) * 0.35;
          if (foe) ty += foe.y < player.y ? 70 : -70;
          player.target = { x: gx, y: clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30) };
        }
        continue;
      }
      if (owner && owner.team === player.team) {
        // My team has it: spread out and offer a pass, one runner ahead.
        const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.3;
        const ahead = player.role === 'FW' ? 130 * TEAMS[player.team].attack : 0;
        player.target = {
          x: clamp(spot.x + shift + ahead, PITCH.x + 24, PITCH.x + PITCH.w - 24),
          y: clamp(spot.y + (ball.y - GOAL_CY) * 0.25, PITCH.y + 24, PITCH.y + PITCH.h - 24),
        };
        continue;
      }
      if (owner) {
        // They have it: the nearest presses, the rest get goal-side.
        const pressers = state.players
          .filter((p) => p.team === player.team && p.role !== 'GK')
          .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
        const secondPresses = pressers[1] === player
          && ((player.team === 0 && ball.x < PITCH.x + PITCH.w * 0.62)
            || (player.team === 1 && ball.x > PITCH.x + PITCH.w * 0.38));
        if (pressers[0] === player || secondPresses) {
          player.target = { x: ball.x, y: ball.y };
        } else {
          const ownGoalX = goalLineX(player.team);
          player.target = {
            x: clamp(ball.x + (ownGoalX - ball.x) * 0.45, PITCH.x + 24, PITCH.x + PITCH.w - 24),
            y: clamp(ball.y + (GOAL_CY - ball.y) * 0.3 + (player.index - 1.5) * 60, PITCH.y + 24, PITCH.y + PITCH.h - 24),
          };
        }
        continue;
      }
      // Loose ball: the nearest chases, the rest hold their shape.
      const chasers = state.players
        .filter((p) => p.team === player.team && p.role !== 'GK')
        .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
      player.target = chasers[0] === player ? { x: ball.x, y: ball.y } : { x: spot.x, y: spot.y };
    }
  }

  function movePlayer(player, dt) {
    const dx = player.target.x - player.x;
    const dy = player.target.y - player.y;
    const d = Math.hypot(dx, dy);
    let speed = player.role === 'GK' ? PLAYER.gkSpeed : PLAYER.speed;
    const wantSprint = player.sprinting && d > 24 && player.stamina > STAMINA.floor;
    if (wantSprint) {
      speed = PLAYER.sprintSpeed;
      player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
      if (player.stamina <= 0) player.canSprint = false;
    } else {
      player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
      if (player.stamina > STAMINA.floor + 10) player.canSprint = true;
    }
    if (state.ball.owner === player) speed *= PLAYER.dribbleFactor;
    if (player.stamina < 25) speed *= 0.92;
    if (d > 4) {
      const vx = (dx / d) * speed;
      const vy = (dy / d) * speed;
      // Ease toward the wanted velocity so turns look like running, not teleporting.
      player.vx += (vx - player.vx) * Math.min(1, 10 * dt);
      player.vy += (vy - player.vy) * Math.min(1, 10 * dt);
      player.fx = dx / d;
      player.fy = dy / d;
    } else {
      player.vx *= Math.max(0, 1 - 8 * dt);
      player.vy *= Math.max(0, 1 - 8 * dt);
    }
    player.x = clamp(player.x + player.vx * dt, PITCH.x + 6, PITCH.x + PITCH.w - 6);
    player.y = clamp(player.y + player.vy * dt, PITCH.y + 8, PITCH.y + PITCH.h - 8);
    if (player.controlCool > 0) player.controlCool -= dt;
  }

  function updateBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      const owner = ball.owner;
      ball.x = owner.x + owner.fx * 18;
      ball.y = owner.y + owner.fy * 18;
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      // Walking the ball over the line counts, same as a shot.
      if (ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM) {
        if (ball.x < PITCH.x) goalScored(1);
        else if (ball.x > PITCH.x + PITCH.w) goalScored(0);
      }
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      if (ball.vz < -260) ball.vz = -ball.vz * 0.35;
      else ball.vz = 0;
      ball.z = 0;
    }
    const drag = ball.z > 0 ? BALL.airDrag : BALL.groundFriction;
    const keep = Math.max(0, 1 - drag * dt);
    ball.vx *= keep;
    ball.vy *= keep;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 420) {
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 6) ball.trail.shift();
    } else if (ball.trail.length > 0) {
      ball.trail.shift();
    }
    // Touchlines: the ball bounces back — arcade rules, no throw-ins.
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y > PITCH.y + PITCH.h - BALL.radius) {
      ball.y = PITCH.y + PITCH.h - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    // Goal lines: a goal, the crossbar, or a bounce off the line.
    const inMouth = ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM;
    if (ball.x < PITCH.x + BALL.radius) {
      if (inMouth && ball.z < GOAL.crossbarZ) goalScored(1);
      else if (inMouth && ball.z >= GOAL.crossbarZ) {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.4;
      } else {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
    } else if (ball.x > PITCH.x + PITCH.w - BALL.radius) {
      if (inMouth && ball.z < GOAL.crossbarZ) goalScored(0);
      else if (inMouth && ball.z >= GOAL.crossbarZ) {
        ball.x = PITCH.x + PITCH.w - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.4;
      } else {
        ball.x = PITCH.x + PITCH.w - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }
    }
  }

  function updatePossession(dt) {
    const ball = state.ball;
    if (ball.owner) {
      // A tackler pressing the carrier wins the ball after a short wrestle.
      const carrier = ball.owner;
      const tackler = closestFoe(carrier, PLAYER.stealRadius);
      if (tackler && tackler.controlCool <= 0) {
        carrier.stealPress += dt;
        if (carrier.stealPress >= PLAYER.stealSeconds) {
          carrier.stealPress = 0;
          ball.owner = null;
          const d = distance(ball.x, ball.y, tackler.x, tackler.y) || 1;
          ball.vx = ((ball.x - tackler.x) / d) * 190;
          ball.vy = ((ball.y - tackler.y) / d) * 190;
          tackler.controlCool = 0.3;
        }
      } else {
        carrier.stealPress = Math.max(0, carrier.stealPress - dt * 2);
      }
      return;
    }
    if (ball.z > 30) return; // a rising shot passes over everyone's head until it drops
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 820) return; // too hot to trap; it must slow down or hit the net first
    let best = null;
    let bestD = Infinity;
    for (const player of state.players) {
      if (player.controlCool > 0) continue;
      // Goalkeepers reach further — and further still at a fast ball: a dive is a save.
      const reach = player.role === 'GK' ? (speed > 480 ? 34 : 27) : 22;
      const d = distance(ball.x, ball.y, player.x, player.y);
      if (d < reach && d < bestD) { bestD = d; best = player; }
    }
    if (best) {
      ball.owner = best;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      ball.trail = [];
      if (best.team === 0 && best.role !== 'GK') state.controlled = state.players.indexOf(best);
    }
  }

  /**
   * Advance one fixed step. `human` is null (AI runs both teams) or
   * { dir: {x,y}, sprint, pass, shoot, click: {x,y} in pitch coordinates | null }.
   * Returns an EVENT_* bitmask.
   */
  function step(dt, human) {
    let events = 0;
    state.cheer = Math.max(0, state.cheer - dt * 0.25);
    if (state.phase === 'over') return events;
    state.phaseT += dt;
    if (state.phase === 'kickoff') {
      for (const player of state.players) movePlayer(player, dt);
      // The ball stays at the kicker's feet through the countdown.
      if (state.ball.owner) {
        state.ball.x = state.ball.owner.x + state.ball.owner.fx * 18;
        state.ball.y = state.ball.owner.y + state.ball.owner.fy * 18;
      }
      if (state.phaseT >= KICKOFF_SECONDS) {
        state.phase = 'play';
        state.phaseT = 0;
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === 'celebrate') {
      if (state.phaseT >= CELEBRATE_SECONDS) {
        // The team that conceded kicks off.
        state.kickoffTeam = 1 - state.lastScorer;
        placeKickoff(state.kickoffTeam);
      }
      return events;
    }
    // phase === 'play'
    state.clock += dt;
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      think();
      state.aiTimer = AI.think;
    }
    const controlledPlayer = state.players[state.controlled];
    if (human && controlledPlayer) {
      // The human steers the ringed Foxes player; the AI handles everyone else.
      const dir = human.dir || { x: 0, y: 0 };
      controlledPlayer.target = {
        x: controlledPlayer.x + dir.x * 60,
        y: controlledPlayer.y + dir.y * 60,
      };
      controlledPlayer.sprinting = Boolean(human.sprint) && controlledPlayer.canSprint;
      if (dir.x !== 0 || dir.y !== 0) {
        controlledPlayer.fx = dir.x;
        controlledPlayer.fy = dir.y;
      }
      if (state.ball.owner === controlledPlayer) {
        if (human.shoot) shootBall(controlledPlayer);
        else if (human.pass) {
          const mate = human.click ? null : openTeammate(controlledPlayer);
          passBall(controlledPlayer, human.click || (mate
            ? { x: mate.x + mate.vx * 0.25, y: mate.y + mate.vy * 0.25 }
            : { x: controlledPlayer.x + controlledPlayer.fx * 200, y: controlledPlayer.y }));
        }
      }
    }
    // AI players act on what think() decided; the human's player is steered above.
    for (const player of state.players) {
      if (human && player === controlledPlayer) {
        player.sprinting = Boolean(human.sprint) && player.canSprint;
      } else {
        player.sprinting = player.role !== 'GK'
          && distance(player.x, player.y, player.target.x, player.target.y) > 120;
      }
      if (state.ball.owner === player && (!human || player !== controlledPlayer)) {
        if (player.wantShoot) shootBall(player);
        else if (player.wantPass && player.passPoint) passBall(player, player.passPoint);
      }
      movePlayer(player, dt);
    }
    updateBall(dt);
    if (state.phase === 'celebrate') {
      // A goal was scored inside updateBall.
      return EVENT_GOAL;
    }
    updatePossession(dt);
    if (state.clock >= MATCH_SECONDS) {
      state.phase = 'over';
      state.phaseT = 0;
      state.banner = null;
      state.ball.owner = null;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    forceGoal,
    formatClock,
  };
}
