export const PRIORITY_SLA = { P1: 25, P2: 50, P3: 90, P4: 150 };
export const IMPACTS = ['Low', 'Medium', 'High'];
export const URGENCIES = ['Low', 'Medium', 'High'];

const matrix = {
  High: { High: 'P1', Medium: 'P2', Low: 'P3' },
  Medium: { High: 'P2', Medium: 'P3', Low: 'P4' },
  Low: { High: 'P3', Medium: 'P4', Low: 'P4' }
};
export function calculatePriority(impact, urgency) {
  return matrix[impact]?.[urgency] ?? null;
}
export function publicTicket(scenario, decision = null, minutesElapsed = 0) {
  const { impact, urgency, action, rationale, correctMessage, guidance, ...visible } = scenario;
  return {
    ...visible,
    // Don't expose the answer key before learners make their assessment.
    priority: decision ? scenario.priority : null,
    slaMinutes: decision ? PRIORITY_SLA[scenario.priority] : null,
    minutesRemaining: null,
    status: decision ? 'completed' : 'open',
    decision
  };
}
export function evaluate(scenario, input, elapsed) {
  const predicted = calculatePriority(input.impact, input.urgency);
  const correctAssessment = input.impact === scenario.impact && input.urgency === scenario.urgency;
  const correctAction = input.action === scenario.action;
  const correctMessage = Number(input.messageIndex) === scenario.correctMessage;
  const finishedAt = elapsed + scenario.effort;
  const metSla = finishedAt <= PRIORITY_SLA[scenario.priority];
  const score = (input.impact === scenario.impact ? 15 : 0)
    + (input.urgency === scenario.urgency ? 15 : 0)
    + (predicted === scenario.priority ? 10 : 0)
    + (correctAction ? 25 : 0)
    + (correctMessage ? 20 : 0)
    + (metSla ? 15 : 0);
  return {
    score, finishedAt, metSla, predictedPriority: predicted,
    correctAssessment, correctAction, correctMessage,
    feedback: {
      correctImpact: scenario.impact, correctUrgency: scenario.urgency,
      correctPriority: scenario.priority, correctAction: scenario.action,
      correctMessageIndex: scenario.correctMessage,
      rationale: scenario.rationale, guidance: scenario.guidance,
      grading: 'Impact 15 • Urgency 15 • Priority 10 • Action 25 • Communication 20 • SLA 15'
    }
  };
}
export function grade(total, max) {
  if (max === 0) return 'Not graded';
  const pct = total / max;
  return pct >= 0.9 ? 'Outstanding' : pct >= 0.75 ? 'Proficient' : pct >= 0.6 ? 'Developing' : 'Needs practice';
}
