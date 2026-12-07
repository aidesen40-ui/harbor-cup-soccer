// Harbor Cup Soccer — the painter.
//
// Draws the whole match on one canvas: the stadium, the striped
// pitch, the goals, the players, the ball (with its shadow when it
// leaves the grass), the scoreboard, the clock, the stamina bar and
// the big banners. It only reads the match; it never changes it.
import { TUNE } from './config.js';

const P = TUNE.pitch;
const CX = (P.x0 + P.x1) / 2;
const CY = (P.y0 + P.y1) / 2;
const MOUTH_TOP = CY - TUNE.goal.mouth / 2;
const MOUTH_BOT = CY + TUNE.goal.mouth / 2;

export function makePainter(canvas) {
  const ctx = canvas.getContext('2d');
  const W = TUNE.view.w;
  const H = TUNE.view.h;

  function pitchLines() {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    // Boundary.
    ctx.strokeRect(P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CX, P.y0);
    ctx.lineTo(CX, P.y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(CX, CY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x = side === 0 ? P.x0 : P.x1;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(
        side === 0 ? x : x - 168,
        CY - 190,
        168,
        380,
      );
      ctx.strokeRect(
        side === 0 ? x : x - 74,
        CY - 104,
        74,
        208,
      );
      ctx.beginPath();
      ctx.arc(x + dir * 118, CY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const cy of [P.y0, P.y1]) {
        ctx.beginPath();
        ctx.arc(x, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function goalFrames() {
    // The nets sit outside the pitch, left and right.
    for (const side of [0, 1]) {
      const x = side === 0 ? P.x0 : P.x1;
      const dir = side === 0 ? -1 : 1;
      const gx0 = side === 0 ? x - TUNE.goal.depth : x;
      ctx.fillStyle = 'rgba(226,232,240,0.28)';
      ctx.fillRect(gx0, MOUTH_TOP, TUNE.goal.depth, TUNE.goal.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let gx = gx0; gx <= gx0 + TUNE.goal.depth; gx += 9) {
        ctx.beginPath();
        ctx.moveTo(gx, MOUTH_TOP);
        ctx.lineTo(gx, MOUTH_BOT);
        ctx.stroke();
      }
      for (let gy = MOUTH_TOP; gy <= MOUTH_BOT; gy += 9) {
        ctx.beginPath();
        ctx.moveTo(gx0, gy);
        ctx.lineTo(gx0 + TUNE.goal.depth, gy);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, MOUTH_TOP);
      ctx.lineTo(x + dir * TUNE.goal.depth, MOUTH_TOP);
      ctx.moveTo(x, MOUTH_BOT);
      ctx.lineTo(x + dir * TUNE.goal.depth, MOUTH_BOT);
      ctx.moveTo(x, MOUTH_TOP);
      ctx.lineTo(x, MOUTH_BOT);
      ctx.stroke();
    }
  }

  function drawHud(match) {
    const s = match.state;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, TUNE.hud.h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, TUNE.hud.h - 3, W, 3);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = TUNE.teams[0].color;
    ctx.fillText(TUNE.teams[0].name.toUpperCase(), 300, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${s.score[0]} – ${s.score[1]}`, 640, 28);
    ctx.fillStyle = TUNE.teams[1].color;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(TUNE.teams[1].name.toUpperCase(), 980, 26);
    // The clock, on the right of the board.
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 28px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(match.displayClock(), 1240, 28);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(248,250,252,0.65)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('HARBOR CUP', 40, 26);
  }

  function drawPlayers(match) {
    const s = match.state;
    for (let i = 0; i < s.players.length; i++) {
      const pl = s.players[i];
      const team = TUNE.teams[pl.team];
      const isCtrl = i === s.controlled && s.phase !== 'title';
      // Ground shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(pl.x, pl.y + TUNE.player.r * 0.7, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shirt.
      ctx.fillStyle = pl.keeper ? team.keeper : team.color;
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, TUNE.player.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(pl.num), pl.x, pl.y + 0.5);
      // The ring marks the player the human steers.
      if (isCtrl) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, TUNE.player.r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      // A sliver of stamina over the ringed player when they sprint.
      if (isCtrl && pl.stamina < 0.999) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(pl.x - 16, pl.y - TUNE.player.r - 12, 32, 5);
        ctx.fillStyle = pl.stamina > 0.3 ? '#4ade80' : '#f87171';
        ctx.fillRect(pl.x - 16, pl.y - TUNE.player.r - 12, 32 * pl.stamina, 5);
      }
    }
  }

  function drawBall(match) {
    const s = match.state;
    const b = s.ball;
    // Shadow stays on the grass; the ball itself rides at height z.
    const shR = Math.max(3, TUNE.ball.r * (1 - b.z / 220));
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, shR + 3, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(b.x, by, TUNE.ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(b.x - 2.5, by - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (b.z > 2) {
      ctx.strokeStyle = 'rgba(248,250,252,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x, by + TUNE.ball.r);
      ctx.lineTo(b.x, b.y + 4);
      ctx.stroke();
    }
  }

  function drawStamina(match) {
    const s = match.state;
    const pl = s.players[s.controlled];
    if (!pl) return;
    const x = 48;
    const y = H - 26;
    ctx.fillStyle = 'rgba(2,6,23,0.55)';
    ctx.fillRect(x - 8, y - 18, 190, 26);
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPRINT', x, y - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x + 52, y - 9, 120, 8);
    ctx.fillStyle = pl.stamina > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(x + 52, y - 9, 120 * pl.stamina, 8);
  }

  function drawBanner(match) {
    const s = match.state;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (s.phase === 'title') {
      ctx.fillStyle = 'rgba(2,6,23,0.62)';
      ctx.fillRect(0, 250, W, 190);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('HARBOR CUP SOCCER', 640, 308);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '28px system-ui, sans-serif';
      ctx.fillText('Ember Foxes  vs  Harbor Seals', 640, 362);
      ctx.fillStyle = '#fde68a';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('WASD / arrows to move · Space to pass · X to shoot · Shift to sprint', 640, 404);
    } else if (s.phase === 'goal' && s.banner) {
      ctx.fillStyle = 'rgba(2,6,23,0.45)';
      ctx.fillRect(0, 300, W, 150);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.fillText(s.banner.text, 640, 348);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '30px system-ui, sans-serif';
      ctx.fillText(s.banner.sub, 640, 408);
    } else if (s.phase === 'done' && s.banner) {
      ctx.fillStyle = 'rgba(2,6,23,0.66)';
      ctx.fillRect(0, 260, W, 200);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 62px system-ui, sans-serif';
      ctx.fillText(s.banner.text, 640, 312);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '34px system-ui, sans-serif';
      ctx.fillText(s.banner.sub, 640, 372);
      ctx.fillStyle = '#fde68a';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('Press Space to play again', 640, 416);
    } else if (s.paused) {
      ctx.fillStyle = 'rgba(2,6,23,0.55)';
      ctx.fillRect(0, 330, W, 90);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText('PAUSED', 640, 375);
    }
  }

  function draw(match) {
    // Stadium surround.
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#14532d');
    grad.addColorStop(1, '#052e16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Mowing stripes.
    const stripeW = (P.x1 - P.x0) / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(P.x0 + i * stripeW, P.y0, stripeW, P.y1 - P.y0);
    }
    ctx.fillStyle = '#15803d';
    ctx.fillRect(P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0);
    // Re-apply stripes over the green base.
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(P.x0 + i * stripeW, P.y0, stripeW, P.y1 - P.y0);
    }
    pitchLines();
    goalFrames();
    drawPlayers(match);
    drawBall(match);
    drawHud(match);
    drawStamina(match);
    drawBanner(match);
  }

  return { draw };
}
