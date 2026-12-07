// Harbor Cup Soccer — the staged scenes for the screenshots.
//
// The playtest loads the game with ?shot=start|play|goal|end&seed=N
// and waits for window.__shotReady. Each scene arranges the match
// into one frozen moment — kick-off, mid-match, a goal celebration,
// full time — so the screenshots show the game as it really looks.
// Nothing here plays the match; it only poses it.
import { TUNE } from './config.js';

const P = TUNE.pitch;
const CX = (P.x0 + P.x1) / 2;
const CY = (P.y0 + P.y1) / 2;

// Spread the two sides into a believable mid-match shape is done
// inline in each pose below, with fixed spots the screenshots can
// rely on.

function poseKickoff(match) {
  const s = match.state;
  match.resetKickoff(0);
  s.phase = 'title';
  s.elapsed = 0;
  s.score = [0, 0];
  s.message = 'Harbor Cup Soccer — press Space to kick off';
}

function posePlay(match) {
  const s = match.state;
  match.resetKickoff(0);
  s.phase = 'play';
  s.score = [1, 0];
  match.setClock(16, 47);
  // A Foxes midfielder carrying the ball towards the Seals box,
  // a Seals defender closing in, the rest spread up the pitch.
  const carrier = s.players[2];
  carrier.x = 880;
  carrier.y = 400;
  carrier.face = 0;
  s.ball.owner = 2;
  s.ball.x = 906;
  s.ball.y = 400;
  s.ball.z = 0;
  const presser = s.players[6];
  presser.x = 940;
  presser.y = 440;
  const runner = s.players[3];
  runner.x = 1020;
  runner.y = 330;
  const keeper = s.players[4];
  keeper.x = P.x1 - 30;
  keeper.y = 400;
  s.players[1].x = 560;
  s.players[1].y = 560;
  s.players[5].x = 700;
  s.players[5].y = 250;
  s.players[7].x = 1050;
  s.players[7].y = 560;
  s.players[0].x = P.x0 + 30;
  s.players[0].y = 420;
  match.refreshControl();
  s.message = 'Kick-off! Ember Foxes vs Harbor Seals';
}

function poseGoal(match) {
  const s = match.state;
  match.resetKickoff(0);
  s.phase = 'goal';
  s.score = [1, 0];
  match.setClock(16, 47);
  s.goalClock = 999;
  s.lastScorer = 0;
  s.banner = { text: 'GOAL!', sub: 'Ember Foxes score! 1 – 0' };
  s.message = 'GOAL! Ember Foxes score! 1 – 0';
  // The ball is in the Seals net; the scorer wheels away.
  s.ball.owner = -1;
  s.ball.x = P.x1 + 12;
  s.ball.y = CY;
  s.ball.z = 0;
  const scorer = s.players[3];
  scorer.x = 1080;
  scorer.y = 380;
  const keeper = s.players[4];
  keeper.x = P.x1 - 10;
  keeper.y = 470;
  s.players[2].x = 980;
  s.players[2].y = 480;
  match.refreshControl();
}

function poseEnd(match) {
  const s = match.state;
  match.resetKickoff(0);
  s.phase = 'done';
  s.score = [2, 3];
  s.elapsed = TUNE.matchSeconds;
  s.banner = {
    text: 'FULL TIME',
    sub: 'Ember Foxes 2 – 3 Harbor Seals',
  };
  s.message = 'Full time! Ember Foxes 2 – 3 Harbor Seals — press Space to play again';
  // Players scattered where the whistle found them.
  s.players[2].x = 700;
  s.players[2].y = 380;
  s.players[3].x = 900;
  s.players[3].y = 500;
  s.players[6].x = 820;
  s.players[6].y = 300;
  s.players[7].x = 1000;
  s.players[7].y = 420;
  s.ball.owner = -1;
  s.ball.x = CX + 40;
  s.ball.y = CY - 60;
  s.ball.z = 0;
  match.refreshControl();
}

export function stageScene(match, kind) {
  if (kind === 'start') poseKickoff(match);
  else if (kind === 'play') posePlay(match);
  else if (kind === 'goal') poseGoal(match);
  else if (kind === 'end') poseEnd(match);
}
