// Harbor Cup Soccer — the match itself.
//
// Pure numbers, no DOM in here: the world is a self-contained
// simulation, so a headless script can run whole matches from it.
// The painter draws it, the pad steers one player, and the sound
// module only ever hears about it through the events queue.
//
// The two teams are indices 0 (Ember Foxes, orange, attacks right)
// and 1 (Harbor Seals, blue, attacks left). Each side fields four:
// a keeper and three outfield players. The ball is either owned by
// a player, who dribbles it, or loose, flying on its own physics
// with a height that rises on a shot and falls back to the grass.
import { TUNE } from './config.js';

const P = TUNE.pitch;
const CX = (P.x0 + P.x1) / 2;
const CY = (P.y0 + P.y1) / 2;
const MOUTH_TOP = CY - TUNE.goal.mouth / 2;
const MOUTH_BOT = CY + TUNE.goal.mouth / 2;

function span(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function unit(x, y) {
  const d = Math.hypot(x, y);
  return d < 1e-6 ? { x: 0, y: 0 } : { x: x / d, y: y / d };
}

// Where each side lines up: keeper on the goal line, then a defender,
// a midfielder and a forward spread up the pitch. The away side is
// the same shape mirrored through the centre spot.
function homeSpots(team) {
  const spots = [
    { x: P.x0 + 34, y: CY, keeper: true },
    { x: P.x0 + 250, y: CY - 170, keeper: false },
    { x: P.x0 + 430, y: CY + 130, keeper: false },
    { x: P.x0 + 580, y: CY - 70, keeper: false },
  ];
  return spots.map((s, i) => {
    const x = team === 0 ? s.x : P.x0 + P.x1 - s.x;
    const y = team === 0 ? s.y : CY - (s.y - CY);
    return { x, y, keeper: s.keeper, num: i + 1 };
  });
}

function buildPlayers() {
  const list = [];
  for (let t = 0; t < 2; t++) {
    for (const s of homeSpots(t)) {
      list.push({
        team: t,
        keeper: s.keeper,
        num: s.num,
        x: s.x,
        y: s.y,
        vx: 0,
        vy: 0,
        face: t === 0 ? 0 : Math.PI,
        stamina: 1,
        press: 0,
        act: 0,
        hold: 0,
        home: { x: s.x, y: s.y },
      });
    }
  }
  return list;
}

export function makeMatch(rng) {
  const m = {
    rng,
    phase: 'title', // 'title' | 'play' | 'goal' | 'done'
    paused: false,
    elapsed: 0, // real seconds of play
    score: [0, 0],
    players: buildPlayers(),
    ball: {
      x: CX,
      y: CY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      owner: -1,
      target: -1,
      grace: 0,
      guard: 0, // brief shield after a gain: no instant re-steal
    },
    controlled: 2, // Foxes midfielder to start with
    banner: null, // { text, sub } while a celebration is up
    message: 'Harbor Cup Soccer — press Space to kick off',
    goalClock: 0,
    lastScorer: -1,
    events: [], // sound cues for the main loop to drain
  };

  // ---- small helpers that close over this match ----------------------

  function nearestFoxesToBall() {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < m.players.length; i++) {
      const pl = m.players[i];
      if (pl.team !== 0 || pl.keeper) continue;
      const d = span(pl.x, pl.y, m.ball.x, m.ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best < 0 ? 2 : best;
  }

  // Who the human steers. The ring always sits on the ball carrier
  // while the Foxes have it, and on the nearest outfield Fox while
  // they defend, so control follows the play by itself.
  function refreshControl() {
    const o = m.ball.owner;
    if (o >= 0) {
      const carrier = m.players[o];
      if (carrier.team === 0 && !carrier.keeper) {
        m.controlled = o;
        return;
      }
    }
    m.controlled = nearestFoxesToBall();
  }

  function setOwner(idx) {
    const b = m.ball;
    b.owner = idx;
    b.target = -1;
    b.grace = 0;
    b.guard = 0.5;
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    b.z = 0;
    const pl = m.players[idx];
    pl.press = 0;
    pl.hold = 0.25;
    for (const other of m.players) other.press = 0;
    refreshControl();
  }

  function resetKickoff(kickTeam) {
    for (let i = 0; i < m.players.length; i++) {
      const pl = m.players[i];
      pl.x = pl.home.x;
      pl.y = pl.home.y;
      pl.vx = 0;
      pl.vy = 0;
      pl.face = pl.team === 0 ? 0 : Math.PI;
      pl.stamina = 1;
      pl.press = 0;
      pl.act = 0;
      pl.hold = 0;
    }
    // The kicking side's forward stands beside the ball at the spot.
    const fwd = m.players[kickTeam === 0 ? 3 : 7];
    fwd.x = CX + (kickTeam === 0 ? -26 : 26);
    fwd.y = CY + 6;
    fwd.face = kickTeam === 0 ? 0 : Math.PI;
    m.ball.x = CX;
    m.ball.y = CY;
    m.ball.z = 0;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.vz = 0;
    m.ball.owner = kickTeam === 0 ? 3 : 7;
    m.ball.target = -1;
    m.ball.grace = 0;
    m.banner = null;
    m.goalClock = 0;
    refreshControl();
  }

  // ---- passing, shooting and keeper distribution --------------------

  // The most open teammate: far from the nearest opponent, with a
  // bias for one up the pitch. Used for both human and AI passes.
  function openMate(mate, passer) {
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < m.players.length; i++) {
      const pl = m.players[i];
      if (pl.team !== passer.team || i === mate) continue;
      let near = Infinity;
      for (const op of m.players) {
        if (op.team === passer.team) continue;
        near = Math.min(near, span(pl.x, pl.y, op.x, op.y));
      }
      const forward = (pl.x - passer.x) * TUNE.teams[passer.team].attacks;
      const score = near + forward * 0.45;
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  function doPass(passerIdx, aim) {
    const passer = m.players[passerIdx];
    let recv = -1;
    let tx = m.ball.x;
    let ty = m.ball.y;
    if (aim) {
      // Click-to-pass: the mate closest to the clicked point.
      let bestD = 280;
      for (let i = 0; i < m.players.length; i++) {
        const pl = m.players[i];
        if (pl.team !== passer.team || i === passerIdx) continue;
        const d = span(pl.x, pl.y, aim.x, aim.y);
        if (d < bestD) {
          bestD = d;
          recv = i;
        }
      }
      if (recv >= 0) {
        tx = m.players[recv].x;
        ty = m.players[recv].y;
      } else {
        tx = aim.x;
        ty = aim.y;
      }
    } else {
      recv = openMate(passerIdx, passer);
      if (recv < 0) return;
      const mate = m.players[recv];
      tx = mate.x + mate.vx * TUNE.pass.lead;
      ty = mate.y + mate.vy * TUNE.pass.lead;
    }
    const d = unit(tx - m.ball.x, ty - m.ball.y);
    const howFar = span(m.ball.x, m.ball.y, tx, ty);
    const speed = clamp(howFar * 2.1, 260, TUNE.pass.speed);
    m.ball.owner = -1;
    m.ball.target = recv;
    m.ball.grace = TUNE.pass.settle;
    m.ball.vx = d.x * speed;
    m.ball.vy = d.y * speed;
    m.ball.vz = 46;
    m.ball.z = 0;
    passer.face = Math.atan2(d.y, d.x);
    m.events.push('kick');
    refreshControl();
  }

  function doShoot(shooterIdx) {
    const shooter = m.players[shooterIdx];
    const dir = TUNE.teams[shooter.team].attacks;
    const goalX = dir > 0 ? P.x1 : P.x0;
    // Aim inside the mouth, away from where the keeper is standing.
    const keeper = m.players[shooter.team === 0 ? 4 : 0];
    const away = keeper.y > CY ? -1 : 1;
    // Most shots are on target; a few are dragged wide of the post.
    const wide = m.rng.chance(0.22);
    const aimY = wide
      ? away > 0
        ? MOUTH_BOT + m.rng.range(10, 60)
        : MOUTH_TOP - m.rng.range(10, 60)
      : clamp(
          CY + away * m.rng.range(28, 72) + m.rng.range(-48, 48),
          MOUTH_TOP + 12,
          MOUTH_BOT - 12,
        );
    const d = unit(goalX - m.ball.x, aimY - m.ball.y);
    m.ball.owner = -1;
    m.ball.target = -1;
    m.ball.grace = 0;
    m.ball.vx = d.x * TUNE.shot.speed;
    m.ball.vy = d.y * TUNE.shot.speed;
    m.ball.vz = TUNE.shot.loft * m.rng.range(0.8, 1.2);
    m.ball.z = 0;
    shooter.face = Math.atan2(d.y, d.x);
    m.events.push('kick');
    refreshControl();
  }

  // A keeper with the ball feeds the freest mate up the pitch instead
  // of standing on it until someone wrestles it away.
  function distribute(keeperIdx) {
    const keeper = m.players[keeperIdx];
    const recv = openMate(keeperIdx, keeper);
    if (recv < 0) return;
    const mate = m.players[recv];
    const d = unit(mate.x - m.ball.x, mate.y - m.ball.y);
    const howFar = span(m.ball.x, m.ball.y, mate.x, mate.y);
    const speed = clamp(howFar * 2.0, 300, 560);
    m.ball.owner = -1;
    m.ball.target = recv;
    m.ball.grace = TUNE.pass.settle;
    m.ball.vx = d.x * speed;
    m.ball.vy = d.y * speed;
    m.ball.vz = 60;
    m.ball.z = 0;
    m.events.push('kick');
    refreshControl();
  }

  // ---- goals, full time, starting and restarting --------------------

  function onGoal(team) {
    m.score[team]++;
    m.phase = 'goal';
    m.goalClock = TUNE.goalPause;
    m.lastScorer = team;
    const name = TUNE.teams[team].name;
    m.banner = { text: 'GOAL!', sub: `${name} score! ${m.score[0]} – ${m.score[1]}` };
    m.message = `GOAL! ${name} score! ${m.score[0]} – ${m.score[1]}`;
    m.events.push('cheer');
    m.events.push('whistle');
    // Park the ball in the net for the celebration.
    m.ball.x = team === 0 ? P.x1 + 12 : P.x0 - 12;
    m.ball.y = CY;
    m.ball.z = 0;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.vz = 0;
    m.ball.owner = -1;
    m.ball.target = -1;
    refreshControl();
  }

  function fullTime() {
    m.phase = 'done';
    m.elapsed = TUNE.matchSeconds;
    m.banner = {
      text: 'FULL TIME',
      sub: `${TUNE.teams[0].name} ${m.score[0]} – ${m.score[1]} ${TUNE.teams[1].name}`,
    };
    m.message = `Full time! ${TUNE.teams[0].name} ${m.score[0]} – ${m.score[1]} ${TUNE.teams[1].name} — press Space to play again`;
    m.events.push('whistle');
  }

  function startPlay() {
    m.phase = 'play';
    m.elapsed = 0;
    m.score = [0, 0];
    resetKickoff(0);
    m.message = 'Kick-off! Ember Foxes vs Harbor Seals';
    m.events.push('whistle');
  }

  function handleClick(pt) {
    const owner = m.ball.owner;
    if (owner < 0) return;
    const carrier = m.players[owner];
    if (carrier.team !== 0 || carrier.keeper) return;
    if (m.players[m.controlled] !== carrier) return;
    doPass(owner, pt);
  }

  // ---- the brains -----------------------------------------------------

  function nearestOpponent(pl) {
    let best = null;
    let bestD = Infinity;
    for (const op of m.players) {
      if (op.team === pl.team) continue;
      const d = span(pl.x, pl.y, op.x, op.y);
      if (d < bestD) {
        bestD = d;
        best = op;
      }
    }
    return { foe: best, d: bestD };
  }

  // Dribble up the pitch, stepping sideways around the nearest
  // opponent instead of running straight into them.
  function dribbleDir(pl) {
    const dir = TUNE.teams[pl.team].attacks;
    const goalX = dir > 0 ? P.x1 : P.x0;
    let dx = goalX - pl.x;
    let dy = CY - pl.y + m.rng.range(-30, 30);
    const { foe, d } = nearestOpponent(pl);
    if (foe && d < 110) {
      const gl = Math.hypot(dx, dy) || 1;
      const px = -dy / gl;
      const py = dx / gl;
      const side =
        (foe.x - pl.x) * px + (foe.y - pl.y) * py > 0 ? -1 : 1;
      dx += px * side * 150;
      dy += py * side * 150;
    }
    return unit(dx, dy);
  }

  // An open patch ahead of the ball for a teammate to run into.
  function supportSpot(pl) {
    const dir = TUNE.teams[pl.team].attacks;
    const lane = (pl.num - 2.5) * 150;
    return {
      x: clamp(m.ball.x + dir * 210, P.x0 + 60, P.x1 - 60),
      y: clamp(CY + lane + (m.ball.y - CY) * 0.3, P.y0 + 50, P.y1 - 50),
    };
  }

  function isNearestDefender(pl) {
    const carrierIdx = m.ball.owner;
    const tx = carrierIdx >= 0 ? m.players[carrierIdx].x : m.ball.x;
    const ty = carrierIdx >= 0 ? m.players[carrierIdx].y : m.ball.y;
    let best = null;
    let bestD = Infinity;
    for (const mate of m.players) {
      if (mate.team !== pl.team || mate.keeper) continue;
      const d = span(mate.x, mate.y, tx, ty);
      if (d < bestD) {
        bestD = d;
        best = mate;
      }
    }
    return best === pl;
  }

  // The carrier's own choices: shoot from range, or lay it off when
  // closed down. Throttled so the AI does not decide every frame.
  function maybeAiAct(pl) {
    if (pl.act > 0 || pl.hold > 0) return;
    const dir = TUNE.teams[pl.team].attacks;
    const goalX = dir > 0 ? P.x1 : P.x0;
    const dGoal = span(pl.x, pl.y, goalX, CY);
    const { d } = nearestOpponent(pl);
    if (dGoal < TUNE.shot.near && m.rng.chance(0.55)) {
      doShoot(m.players.indexOf(pl));
      pl.act = 0.9;
      return;
    }
    if (d < 62 && m.rng.chance(0.7)) {
      doPass(m.players.indexOf(pl), null);
      pl.act = 0.7;
      return;
    }
    if (m.rng.chance(0.02)) {
      doPass(m.players.indexOf(pl), null);
      pl.act = 0.7;
    }
  }

  // One player's movement for this frame. The human steers the ringed
  // player with the pad; everyone else plays their own game, and the
  // ringed player falls back to the AI when the pad is idle — which is
  // also what makes a headless AI-vs-AI simulation play itself.
  function movePlayer(pl, dt, pad) {
    const idx = m.players.indexOf(pl);
    const isCtrl = idx === m.controlled;
    const ownerIdx = m.ball.owner;
    const iAmOwner = ownerIdx === idx;
    const myTeamHasIt = ownerIdx >= 0 && m.players[ownerIdx].team === pl.team;

    let want = { x: 0, y: 0 };
    let wantSprint = false;

    if (pl.keeper) {
      const goalX = pl.team === 0 ? P.x0 : P.x1;
      const inwards = pl.team === 0 ? 1 : -1;
      if (iAmOwner) {
        if (pl.act <= 0) distribute(idx);
        want = { x: 0, y: 0 };
      } else {
        const bd = span(pl.x, pl.y, m.ball.x, m.ball.y);
        if (ownerIdx < 0 && bd < 200 && m.ball.z < 40) {
          // A loose ball near the box: come out and meet it.
          want = unit(m.ball.x - pl.x, m.ball.y - pl.y);
        } else {
          // Shuffle along the line, tracking the ball. When a shot is
          // racing at this goal, cut to where it will cross the line
          // instead of where it is now.
          const b = m.ball;
          let ty = clamp(b.y, MOUTH_TOP + 12, MOUTH_BOT - 12);
          const racing =
            ownerIdx < 0 &&
            b.z < TUNE.goal.bar &&
            ((pl.team === 0 && b.vx < -60) || (pl.team === 1 && b.vx > 60));
          if (racing) {
            const t = (goalX - b.x) / b.vx;
            if (t > 0 && t < 1.2) {
              ty = clamp(b.y + b.vy * t, MOUTH_TOP + 12, MOUTH_BOT - 12);
            }
          }
          const tx = goalX + inwards * 34;
          want = unit(tx - pl.x, ty - pl.y);
          if (span(pl.x, pl.y, tx, ty) < 6) want = { x: 0, y: 0 };
        }
      }
    } else if (iAmOwner) {
      // The carrier dribbles. When a human is steering the ringed
      // player their stick decides; otherwise (the AI's side, or a
      // human sitting idle) the carrier thinks for itself, or it
      // would dribble into tackles and never shoot or pass.
      let steered = false;
      if (isCtrl && pad) {
        const ax = pad.axis();
        if (ax.x !== 0 || ax.y !== 0) {
          want = ax;
          wantSprint = pad.sprinting();
          steered = true;
        }
      }
      if (!steered) {
        want = dribbleDir(pl);
        maybeAiAct(pl);
      }
    } else if (myTeamHasIt) {
      const spot = supportSpot(pl);
      want = unit(spot.x - pl.x, spot.y - pl.y);
      if (span(pl.x, pl.y, spot.x, spot.y) < 10) want = { x: 0, y: 0 };
      if (isCtrl && pad) {
        const ax = pad.axis();
        if (ax.x !== 0 || ax.y !== 0) {
          want = ax;
          wantSprint = pad.sprinting();
        }
      }
    } else {
      if (isNearestDefender(pl)) {
        const tx = ownerIdx >= 0 ? m.players[ownerIdx].x : m.ball.x;
        const ty = ownerIdx >= 0 ? m.players[ownerIdx].y : m.ball.y;
        want = unit(tx - pl.x, ty - pl.y);
        wantSprint = true;
      } else {
        want = unit(pl.home.x - pl.x, pl.home.y - pl.y);
        if (span(pl.x, pl.y, pl.home.x, pl.home.y) < 12) want = { x: 0, y: 0 };
      }
      if (isCtrl && pad) {
        const ax = pad.axis();
        if (ax.x !== 0 || ax.y !== 0) {
          want = ax;
          wantSprint = pad.sprinting();
        }
      }
    }

    const top =
      TUNE.player.top * (wantSprint && pl.stamina > 0 ? TUNE.player.sprintBoost : 1);
    pl.vx += want.x * TUNE.player.accel * dt;
    pl.vy += want.y * TUNE.player.accel * dt;
    const fr = Math.exp(-6 * dt);
    pl.vx *= fr;
    pl.vy *= fr;
    const sp = Math.hypot(pl.vx, pl.vy);
    if (sp > top) {
      pl.vx = (pl.vx / sp) * top;
      pl.vy = (pl.vy / sp) * top;
    }
    pl.x += pl.vx * dt;
    pl.y += pl.vy * dt;
    if (wantSprint && (want.x !== 0 || want.y !== 0) && pl.stamina > 0) {
      pl.stamina = Math.max(0, pl.stamina - TUNE.player.staminaDrain * dt);
    } else {
      pl.stamina = Math.min(1, pl.stamina + TUNE.player.staminaRegen * dt);
    }
    // Keepers may step into their own net; everyone else stays on grass.
    const minX = pl.keeper && pl.team === 0 ? P.x0 - TUNE.goal.depth : P.x0;
    const maxX = pl.keeper && pl.team === 1 ? P.x1 + TUNE.goal.depth : P.x1;
    pl.x = clamp(pl.x, minX + TUNE.player.r, maxX - TUNE.player.r);
    pl.y = clamp(pl.y, P.y0 + TUNE.player.r, P.y1 - TUNE.player.r);
    if (want.x !== 0 || want.y !== 0) pl.face = Math.atan2(want.y, want.x);
    if (pl.act > 0) pl.act -= dt;
    if (pl.hold > 0) pl.hold -= dt;
  }

  // ---- the ball -------------------------------------------------------

  // A keeper is a wall the ball can run into: a slow ball is held,
  // a fast one is parried away. Shots aimed at the corners beat
  // them; shots straight at them do not.
  function keeperContact() {
    const b = m.ball;
    if (b.owner >= 0 || b.z >= TUNE.goal.bar) return;
    for (let k = 0; k < 2; k++) {
      const keeper = m.players[k === 0 ? 0 : 4];
      const d = span(keeper.x, keeper.y, b.x, b.y);
      if (d >= TUNE.player.r + TUNE.ball.r + 2) continue;
      const speed = Math.hypot(b.vx, b.vy);
      const holdP = clamp(0.8 - speed / 1200, 0.2, 0.85);
      if (m.rng.chance(holdP)) {
        setOwner(k === 0 ? 0 : 4);
        keeper.act = 0.5; // a beat to look up, then distribute
        m.events.push('save');
      } else {
        const n = unit(b.x - keeper.x, b.y - keeper.y);
        const dot = b.vx * n.x + b.vy * n.y;
        b.vx = (b.vx - 2 * dot * n.x) * 0.55;
        b.vy = (b.vy - 2 * dot * n.y) * 0.55;
        b.vz = 120;
        b.x = keeper.x + n.x * (TUNE.player.r + TUNE.ball.r + 3);
        b.y = keeper.y + n.y * (TUNE.player.r + TUNE.ball.r + 3);
        m.events.push('save');
      }
      return;
    }
  }

  function stepBall(dt) {
    const b = m.ball;
    if (b.grace > 0) b.grace -= dt;
    if (b.guard > 0) b.guard -= dt;
    if (b.owner >= 0) {
      const o = m.players[b.owner];
      b.x = o.x + Math.cos(o.face) * (TUNE.player.r + TUNE.ball.r - 2);
      b.y = o.y + Math.sin(o.face) * (TUNE.player.r + TUNE.ball.r - 2);
      b.z = 0;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      return;
    }
    if (b.z > 0 || b.vz > 0) {
      b.vz -= TUNE.ball.gravity * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = Math.abs(b.vz) > 120 ? -b.vz * 0.35 : 0;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const damp = Math.exp(-(b.z > 0 ? TUNE.ball.airDrag : TUNE.ball.drag) * dt);
    b.vx *= damp;
    b.vy *= damp;
    if (Math.hypot(b.vx, b.vy) < TUNE.ball.stop && b.z === 0) {
      b.vx = 0;
      b.vy = 0;
    }

    // Touchlines bounce (arcade rules, no throw-ins). The ends bounce
    // too, except inside a goal mouth under the bar: that is a goal.
    if (b.y < P.y0 + TUNE.ball.r) {
      b.y = P.y0 + TUNE.ball.r;
      b.vy = Math.abs(b.vy) * 0.7;
    }
    if (b.y > P.y1 - TUNE.ball.r) {
      b.y = P.y1 - TUNE.ball.r;
      b.vy = -Math.abs(b.vy) * 0.7;
    }
    if (b.x < P.x0 + TUNE.ball.r) {
      const inMouth = b.y > MOUTH_TOP && b.y < MOUTH_BOT;
      if (inMouth && b.z < TUNE.goal.bar) {
        onGoal(1);
        return;
      }
      if (inMouth && b.z >= TUNE.goal.bar) {
        b.x = P.x0 + TUNE.ball.r;
        b.vx = Math.abs(b.vx) * 0.6;
        b.vz = Math.abs(b.vz) * 0.5 + 60;
        m.events.push('bar');
      } else {
        b.x = P.x0 + TUNE.ball.r;
        b.vx = Math.abs(b.vx) * 0.7;
      }
    }
    if (b.x > P.x1 - TUNE.ball.r) {
      const inMouth = b.y > MOUTH_TOP && b.y < MOUTH_BOT;
      if (inMouth && b.z < TUNE.goal.bar) {
        onGoal(0);
        return;
      }
      if (inMouth && b.z >= TUNE.goal.bar) {
        b.x = P.x1 - TUNE.ball.r;
        b.vx = -Math.abs(b.vx) * 0.6;
        b.vz = Math.abs(b.vz) * 0.5 + 60;
        m.events.push('bar');
      } else {
        b.x = P.x1 - TUNE.ball.r;
        b.vx = -Math.abs(b.vx) * 0.7;
      }
    }

    keeperContact();

    // A low loose ball is trapped by the first player close enough —
    // the intended receiver first, while the pass is still settling.
    if (b.owner < 0 && b.z < 18) {
      if (b.target >= 0 && b.grace > 0) {
        const t = m.players[b.target];
        if (span(t.x, t.y, b.x, b.y) < TUNE.player.r + TUNE.ball.r + 8) {
          setOwner(b.target);
          return;
        }
      }
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < m.players.length; i++) {
        const pl = m.players[i];
        const d = span(pl.x, pl.y, b.x, b.y);
        if (d < TUNE.player.r + TUNE.ball.r + 6 && d < bestD) {
          best = i;
          bestD = d;
        }
      }
      if (best >= 0) setOwner(best);
    }
  }

  // Press the carrier shoulder-to-shoulder; hold it for a third of a
  // second and the ball is yours.
  function stepTackles(dt) {
    const owner = m.ball.owner;
    if (owner < 0) return;
    if (m.ball.guard > 0) return;
    const carrier = m.players[owner];
    for (let i = 0; i < m.players.length; i++) {
      const pl = m.players[i];
      if (pl.team === carrier.team) continue;
      const d = span(pl.x, pl.y, carrier.x, carrier.y);
      if (d < TUNE.player.r + TUNE.ball.r + 4) {
        pl.press += dt;
        if (pl.press >= TUNE.player.tackleSeconds) {
          setOwner(i);
          m.events.push('kick');
          return;
        }
      } else {
        pl.press = 0;
      }
    }
  }

  // ---- the frame ------------------------------------------------------

  function update(dt, pad) {
    if (pad.pressed('pause') && m.phase === 'play') {
      m.paused = !m.paused;
      m.message = m.paused
        ? 'Paused — press P to resume'
        : 'Kick-off! Ember Foxes vs Harbor Seals';
    }
    if (m.paused) return;

    if (m.phase === 'title') {
      if (pad.pressed('pass')) startPlay();
      return;
    }
    if (m.phase === 'done') {
      if (pad.pressed('pass')) startPlay();
      return;
    }
    if (m.phase === 'goal') {
      m.goalClock -= dt;
      if (m.goalClock <= 0) {
        resetKickoff(1 - m.lastScorer);
        m.phase = 'play';
        m.message = 'Kick-off! Ember Foxes vs Harbor Seals';
      }
      return;
    }

    // Playing.
    m.elapsed += dt;
    if (m.elapsed >= TUNE.matchSeconds) {
      fullTime();
      return;
    }

    const click = pad.takeClick();
    if (click) handleClick(click);

    const owner = m.ball.owner;
    const ctrl = m.players[m.controlled];
    if (owner >= 0 && m.players[owner] === ctrl && !ctrl.keeper) {
      if (pad.pressed('pass')) doPass(owner, null);
      else if (pad.pressed('shoot')) doShoot(owner);
    }

    for (const pl of m.players) movePlayer(pl, dt, pad);
    stepBall(dt);
    stepTackles(dt);
  }

  function displayClock() {
    const dm = (m.elapsed / TUNE.matchSeconds) * TUNE.displayMinutes;
    const mm = Math.floor(dm);
    const ss = Math.floor((dm - mm) * 60);
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  // Set the board clock directly (minutes:seconds on the 90-minute
  // scale) — the staged screenshots use this.
  function setClock(min, sec) {
    const dm = min + sec / 60;
    m.elapsed = (dm / TUNE.displayMinutes) * TUNE.matchSeconds;
  }

  function takeEvents() {
    return m.events.splice(0, m.events.length);
  }

  resetKickoff(0);

  return {
    state: m,
    update,
    displayClock,
    setClock,
    takeEvents,
    startPlay,
    resetKickoff,
    refreshControl,
    get players() {
      return m.players;
    },
    get ball() {
      return m.ball;
    },
    get phase() {
      return m.phase;
    },
    get score() {
      return m.score;
    },
  };
}
