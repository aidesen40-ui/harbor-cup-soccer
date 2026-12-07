// Everything the eye sees: the stands and crowd, the striped pitch with
// its markings, the goals and nets, the two kits, the ball (with a shadow
// on the grass, so a rising shot reads), the scoreboard and clock, and the
// title, pause, goal and full-time screens. The canvas is a fixed
// 1280x720 logical area; CSS scales it to the window.

import { BALL, CROWD_COLORS, FIELD, FONT, GOAL, PALETTE, PITCH, TEAMS } from './config.js';
import { formatClock, mouthRange } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function seeded(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  // The crowd: fixed seats with fixed colours, so every screenshot of the
  // same scene looks the same. The scoreboard sits over the middle of the
  // top stand, so no seats are drawn under it.
  const crowd = [];
  const rng = seeded(20261207);
  function fillStand(x0, y0, x1, y1) {
    for (let y = y0; y < y1; y += 15) {
      for (let x = x0; x < x1; x += 14) {
        if (x > 430 && x < 850 && y < 72) continue;
        crowd.push({
          x: x + rng() * 8,
          y: y + rng() * 7,
          r: 3.4 + rng() * 1.6,
          color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
  }
  fillStand(10, 8, 1270, 78);
  fillStand(10, 644, 1270, 712);
  fillStand(8, 90, 78, 630);
  fillStand(1202, 90, 1272, 630);

  function drawCrowd(now, cheer) {
    for (const seat of crowd) {
      const bounce = cheer > 0.02
        ? -Math.abs(Math.sin(now * 0.012 + seat.phase)) * cheer * 7
        : Math.sin(now * 0.002 + seat.phase) * 0.8;
      ctx.fillStyle = seat.color;
      ctx.beginPath();
      ctx.arc(seat.x, seat.y + bounce, seat.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 11;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.stripeA : PALETTE.stripeB;
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas, spots and corner arcs, both ends.
    const cy = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), cy - 165, 150, 330);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), cy - 105, 62, 210);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      for (const cornerY of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        const start = side === 0 ? (cornerY === PITCH.y ? 0 : -Math.PI / 2) : (cornerY === PITCH.y ? Math.PI / 2 : Math.PI);
        const end = side === 0 ? (cornerY === PITCH.y ? Math.PI / 2 : 0) : (cornerY === PITCH.y ? Math.PI : Math.PI * 1.5);
        ctx.arc(x0, cornerY, 20, start, end);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    const { top, bottom } = mouthRange();
    for (const side of [0, 1]) {
      const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? -1 : 1;
      const netX0 = Math.min(lineX, lineX + dir * GOAL.depth);
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(netX0, top, GOAL.depth, bottom - top);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let x = netX0; x <= netX0 + GOAL.depth; x += 10) {
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
      }
      for (let y = top; y <= bottom; y += 10) {
        ctx.beginPath();
        ctx.moveTo(netX0, y);
        ctx.lineTo(netX0 + GOAL.depth, y);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = PALETTE.post;
      ctx.fillRect(lineX - 3, top - 3, 6, bottom - top + 6);
      ctx.fillRect(Math.min(lineX, lineX + dir * 4) - 2, top - 5, GOAL.depth + 8, 5);
      ctx.fillRect(Math.min(lineX, lineX + dir * 4) - 2, bottom, GOAL.depth + 8, 5);
    }
  }

  function drawPlayers(state, now) {
    for (const player of state.players) {
      const team = TEAMS[player.team];
      const radius = player.role === 'GK' ? 15 : 13;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + radius * 0.75, radius, radius * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled player: the ring the human steers by.
      if (state.players[state.controlled] === player) {
        const pulse = 3 + Math.sin(now * 0.008) * 1.5;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(player.x, player.y, radius + 5 + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Kit.
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(player.x, player.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.kitDark;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.index + 1), player.x, player.y + 0.5);
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(player.x + player.fx * radius, player.y + player.fy * radius);
      ctx.lineTo(player.x + player.fx * (radius + 6), player.y + player.fy * (radius + 6));
      ctx.stroke();
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Motion trail: the ball reads at speed.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const spot = ball.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.10 + (i / ball.trail.length) * 0.16})`;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, BALL.radius * (0.5 + (i / ball.trail.length) * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow stays on the grass; the ball lifts off it when a shot rises.
    const lift = ball.z * 0.55;
    const shadowScale = Math.max(0.45, 1 - ball.z / 320);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 7, BALL.radius * shadowScale, BALL.radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL.radius + ball.z * 0.015, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballMark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    for (const [dx, dy] of [[-3, -2], [3, -3], [0, 3]]) {
      ctx.beginPath();
      ctx.arc(ball.x + dx, ball.y - lift + dy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(state) {
    const w = 340;
    const h = 52;
    const x = (FIELD.width - w) / 2;
    const y = 10;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 12);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillText(TEAMS[0].short, x + 52, y + h / 2 + 1);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${state.score[0]} – ${state.score[1]}`, x + w / 2, y + h / 2 + 1);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.fillText(TEAMS[1].short, x + w - 52, y + h / 2 + 1);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(formatClock(state.clock), x + w / 2, y + h + 14);
  }

  function drawStamina(state) {
    const player = state.players[state.controlled];
    if (!player) return;
    const x = 24;
    const y = FIELD.height - 44;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, 190, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT', x + 10, y + 15);
    const w = 110;
    const frac = player.stamina / 100;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x + 66, y + 10, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = frac > 0.35 ? '#69db7c' : frac > 0.15 ? '#ffd43b' : '#ff6b6b';
    if (frac > 0.02) {
      roundRect(ctx, x + 66, y + 10, Math.max(8, w * frac), 10, 5);
      ctx.fill();
    }
    const hint = 'WASD move · Space pass · X shoot · Shift sprint · Click to pass · P pause';
    const hintW = ctx.measureText(hint).width;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, FIELD.width - 24 - hintW - 16, y, hintW + 16, 30, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(hint, FIELD.width - 32, y + 15);
  }

  function dim() {
    ctx.fillStyle = 'rgba(6,18,11,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function centerText(lines) {
    let y = FIELD.height / 2 - (lines.length - 1) * 34;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const line of lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, FIELD.width / 2, y);
      y += line.gap;
    }
  }

  function draw(state, screen, best) {
    const now = performance.now();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stands behind the pitch.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawCrowd(now, state.cheer);
    drawPitch();
    drawGoals();
    drawPlayers(state, now);
    drawBall(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawScoreboard(state);
      drawStamina(state);
    }
    if (state.phase === 'kickoff' && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(12,20,14,0.8)';
      roundRect(ctx, FIELD.width / 2 - 90, FIELD.height / 2 - 118, 180, 44, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KICK-OFF', FIELD.width / 2, FIELD.height / 2 - 96);
    }
    if (state.phase === 'celebrate' && state.banner) {
      const team = TEAMS[state.banner.team];
      ctx.fillStyle = 'rgba(6,18,11,0.45)';
      ctx.fillRect(0, FIELD.height / 2 - 110, FIELD.width, 190);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 84px ${FONT}`;
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText('GOAL!', FIELD.width / 2, FIELD.height / 2 - 30);
      ctx.fillStyle = team.kit;
      ctx.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2 - 30);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillText(`${state.banner.text}  ${state.score[0]} – ${state.score[1]}`, FIELD.width / 2, FIELD.height / 2 + 42);
    }
    if (screen === SCREEN_TITLE) {
      dim();
      centerText([
        { text: 'HARBOR CUP', font: `bold 76px ${FONT}`, color: PALETTE.gold, gap: 84 },
        { text: 'Ember Foxes  vs  Harbor Seals', font: `bold 30px ${FONT}`, color: PALETTE.text, gap: 52 },
        { text: 'A two-minute match. Most goals takes the cup.', font: `20px ${FONT}`, color: PALETTE.muted, gap: 44 },
        { text: 'Press Space or click to kick off', font: `bold 24px ${FONT}`, color: '#ffffff', gap: 40 },
        { text: 'WASD / arrows move · Space pass · X shoot · Shift sprint · Click the pitch to pass there', font: `17px ${FONT}`, color: PALETTE.muted, gap: 0 },
      ]);
    } else if (screen === SCREEN_PAUSED) {
      dim();
      centerText([
        { text: 'PAUSED', font: `bold 64px ${FONT}`, color: PALETTE.text, gap: 56 },
        { text: 'Press P or Space to keep playing', font: `20px ${FONT}`, color: PALETTE.muted, gap: 0 },
      ]);
    } else if (screen === SCREEN_OVER) {
      dim();
      const fox = state.score[0];
      const sea = state.score[1];
      const result = fox > sea
        ? 'Ember Foxes win the Harbor Cup!'
        : sea > fox ? 'Harbor Seals take it — run it back?' : 'Honours shared — a draw under the lights.';
      centerText([
        { text: 'FULL TIME', font: `bold 64px ${FONT}`, color: PALETTE.gold, gap: 78 },
        { text: `${TEAMS[0].short}  ${fox} – ${sea}  ${TEAMS[1].short}`, font: `bold 46px ${FONT}`, color: PALETTE.text, gap: 56 },
        { text: result, font: `24px ${FONT}`, color: PALETTE.text, gap: 44 },
        { text: best > 0 ? `Best Foxes margin this browser: ${best}` : '', font: `18px ${FONT}`, color: PALETTE.muted, gap: 40 },
        { text: 'Press Space to play again', font: `bold 22px ${FONT}`, color: '#ffffff', gap: 0 },
      ]);
    }
  }

  return { draw };
}
