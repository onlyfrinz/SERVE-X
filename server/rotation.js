import { randomInt } from 'node:crypto';
import { scenarioGroups } from './scenarios.js';

export function shuffled(values, pick = randomInt) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Shared persistent bags allocate one variant per issue type to each NEW session.
// Resuming a session never draws again. Reservations prevent concurrent learners
// receiving the same round; abandoned rounds retain their reserved tickets.
export function drawRound(state, pick = randomInt) {
  const tickets = [];
  const nextState = state.map((bag, index) => {
    let remaining = [...bag.remaining];
    if (!remaining.length) {
      remaining = shuffled(scenarioGroups[index].map(s => s.id), pick);
      if (remaining[0] === bag.last) {
        const swap = 1 + pick(remaining.length - 1);
        [remaining[0], remaining[swap]] = [remaining[swap], remaining[0]];
      }
    }
    const id = remaining.shift();
    const ticket = scenarioGroups[index].find(s => s.id === id);
    if (!ticket) throw new Error('Invalid scenario rotation state');
    tickets.push(ticket);
    return { remaining, last: id };
  });
  return { tickets, nextState };
}
