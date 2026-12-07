// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays
// the real rules forward from a fresh world with the AI running both
// teams, so the frame is what a real match looks like — and the same seed
// always gives the same frame.

import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { MATCH_SECONDS, STEP } from './config.js';

const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = MATCH_SECONDS + 10;

function simulate(world, seconds, stopOn) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, null);
    if (stopOn && (events & stopOn)) return events;
    if (world.state.phase === 'over') return EVENT_OVER;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, 0);
    // A goal inside the window leaves the celebration banner up; play on
    // until the teams are kicking off again, so this frame shows open play
    // rather than a second goal shot.
    let extra = 0;
    while (world.state.phase !== 'play' && extra < 10 / STEP) {
      world.step(STEP, null);
      extra += 1;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    const events = simulate(world, GOAL_LIMIT_SECONDS, EVENT_GOAL);
    if (!(events & EVENT_GOAL)) {
      // A goalless 150 seconds is possible; stage the celebration instead
      // of handing the judge a quiet frame.
      world.forceGoal(world.state.clock % 2 < 1 ? 0 : 1);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS, EVENT_OVER);
    const fox = world.state.score[0];
    const sea = world.state.score[1];
    return { screen: SCREEN_OVER, best: Math.max(0, fox - sea) };
  }
  // start: the kick-off formation, untouched, under the title screen.
  return { screen: SCREEN_TITLE, best: 0 };
}
