import { variants } from './variants.js';
// Every scenario represents a simulated (not real) IT service desk ticket.
// Internal answer keys stay server-side; publicTicket() strips them before transfer.
export const originalScenarios = [
  {
    id: 'INC-1001', title: 'Company system is down', type: 'Major Incident', category: 'Application',
    requester: 'Operations Manager', department: 'Operations', affected: '50 employees',
    description: 'Our order management system is unavailable. All 50 employees in Operations are blocked from processing customer orders.',
    impact: 'High', urgency: 'High', action: 'escalate', priority: 'P1', effort: 7,
    rationale: 'A business-critical service outage affecting many employees requires a major-incident response and immediate escalation.',
    communications: [
      'We acknowledge the widespread outage, have initiated a high-priority incident, and will provide updates as we investigate.',
      'Please try restarting your computers and contact us again tomorrow.',
      'This seems minor. No further action is needed.'
    ], correctMessage: 0,
    guidance: 'Log scope and business impact, alert the incident response team, and communicate updates.'
  },
  {
    id: 'SEC-1002', title: 'Suspicious email with a link', type: 'Security Incident', category: 'Security',
    requester: 'Finance Associate', department: 'Finance', affected: '1 device; potential wider risk',
    description: 'I clicked a strange attachment in an email that looked like it came from payroll. A login box suddenly appeared.',
    impact: 'Medium', urgency: 'High', action: 'escalate', priority: 'P2', effort: 11,
    rationale: 'Possible phishing and credential compromise need prompt containment and a security-team escalation; do not dismiss the report.',
    communications: [
      'It is probably safe. Continue working until anything unusual happens.',
      'Thank you for reporting this. Stop interacting with the email; we are escalating to security and will guide you through the next steps.',
      'Delete the email now so that we do not need to document it.'
    ], correctMessage: 1,
    guidance: 'Preserve evidence, guide the user to stop interacting, and escalate under security policy.'
  },
  {
    id: 'INC-1003', title: 'Workstation will not turn on', type: 'Incident', category: 'Hardware',
    requester: 'Sales Coordinator', department: 'Sales', affected: '1 employee; urgent customer meeting',
    description: 'My desktop will not power on. I have an important client presentation starting soon, and no spare workstation.',
    impact: 'Medium', urgency: 'High', action: 'troubleshoot', priority: 'P2', effort: 12,
    rationale: 'A time-critical single-user incident warrants prompt diagnosis and a workable alternative while documenting the issue.',
    communications: [
      'I understand the meeting is urgent. I will check power and connections and arrange a workaround or replacement if needed.',
      'This is not IT\'s problem. Please buy another computer.',
      'We can check it next week; no need to log a ticket.'
    ], correctMessage: 0,
    guidance: 'Check power path and peripherals, try safe diagnostics, and arrange a workaround if unresolved.'
  },
  {
    id: 'REQ-1004', title: 'Locked out of account', type: 'Access Request', category: 'Identity & Access',
    requester: 'HR Assistant', department: 'Human Resources', affected: '1 employee; deadline today',
    description: 'I forgot my password and am locked out of the HR portal. I need to submit the report before the afternoon cutoff.',
    impact: 'Low', urgency: 'High', action: 'verify', priority: 'P3', effort: 8,
    rationale: 'Identity verification is mandatory before account recovery. Urgency affects queue placement but never overrides verification.',
    communications: [
      'I will send a password to any email address you provide, with no verification.',
      'I can help with the reset. First, we will verify your identity using the approved recovery process.',
      'Share your current password with me so I can confirm it.'
    ], correctMessage: 1,
    guidance: 'Verify the requester under policy before resetting credentials; never ask for their password.'
  },
  {
    id: 'INC-1005', title: 'VPN connection is very slow', type: 'Incident', category: 'Network',
    requester: 'Remote Analyst', department: 'Analytics', affected: 'Several remote team members',
    description: 'The VPN connects, but shared files open very slowly. A few colleagues working remotely reported the same problem.',
    impact: 'Medium', urgency: 'Medium', action: 'troubleshoot', priority: 'P3', effort: 10,
    rationale: 'A moderately impactful performance incident should be scoped and diagnosed, with escalation if a wider service issue emerges.',
    communications: [
      'We have logged the slowdown. I will check VPN status and connection details, then update you with findings or a workaround.',
      'Just stop working remotely; your connection is your responsibility.',
      'We closed the request because the VPN still connects.'
    ], correctMessage: 0,
    guidance: 'Check scope, network status, bandwidth and recent changes; document findings and next steps.'
  },
  {
    id: 'REQ-1006', title: 'Install approved design software', type: 'Service Request', category: 'Software',
    requester: 'Design Intern', department: 'Creative', affected: '1 employee; non-urgent request',
    description: 'Can you install the company-approved design software on my assigned computer sometime this week?',
    impact: 'Low', urgency: 'Low', action: 'fulfill', priority: 'P4', effort: 9,
    rationale: 'This is a standard service request, not an outage. Verify licensing/approval and fulfill through the request process.',
    communications: [
      'I installed a random version found online. Please ignore license warnings.',
      'I have logged your request. I will confirm approval and licensing, then schedule the installation.',
      'Your request must be escalated as a company-wide emergency.'
    ], correctMessage: 1,
    guidance: 'Confirm approvals and license availability, schedule fulfillment, and update the requester.'
  }
];

export const actions = [
  { id: 'escalate', label: 'Escalate to the appropriate specialist or incident team' },
  { id: 'troubleshoot', label: 'Diagnose the issue and attempt a safe workaround or fix' },
  { id: 'verify', label: 'Verify identity and complete an approved account recovery' },
  { id: 'fulfill', label: 'Process the approved service request and schedule fulfillment' },
  { id: 'close', label: 'Close the ticket without investigating or confirming' }
];

export const playbook = [
  { name: 'Impact vs. urgency', tag: 'Prioritization', body: 'Impact is the scope of disruption; urgency is how soon harm will occur. Together they determine ticket priority. Do not assume that every frustrated user has a P1 incident.' },
  { name: 'Incident management', tag: 'Incident', body: 'Restore affected services safely and quickly. Document symptoms, scope, diagnosis, workarounds, escalation, and the user-facing update.' },
  { name: 'Major-incident escalation', tag: 'Escalation', body: 'Widespread, business-critical outages demand rapid coordination. Record business impact, raise a major incident, and give consistent status updates.' },
  { name: 'Service request fulfillment', tag: 'Request', body: 'A routine installation or access request should follow approval and licensing policies, even when fulfillment is straightforward.' },
  { name: 'Account recovery', tag: 'Security', body: 'Always verify identity using an approved channel. Never ask for an existing password or issue access based only on a claim of urgency.' },
  { name: 'Communicate with empathy', tag: 'Communication', body: 'A good response acknowledges impact, states the next action, and promises realistic updates. Avoid blame, false certainty, and unsupported assurances.' },
  { name: 'SLA decision-making', tag: 'SLA', body: 'A Service Level Agreement defines service targets. In SERVE-X, each ticket has a simulated deadline; decisions advance the clock, so ticket order changes outcomes.' },
  { name: 'Potential phishing', tag: 'Security', body: 'Do not tell users to ignore suspicious activity. Preserve evidence, stop risky interaction, and engage the security team according to policy.' }
];


export const scenarioGroups = originalScenarios.map((original, group) => [original,
  ...variants[group].map((fields, index) => {
    const [title, requester, department, affected, description, guidance, reply] = fields;
    const correctMessage = (index + group) % 3;
    const communications = original.communications.filter((_, i) => i !== original.correctMessage);
    communications.splice(correctMessage, 0, reply);
    return { ...original, id: original.id + '-V' + (index + 1), title, requester, department,
      affected, description, guidance, rationale: guidance, communications, correctMessage };
  })
]);
export const scenarios = scenarioGroups.flat();
export const TICKETS_PER_SESSION = scenarioGroups.length;

const generalAdvice = [
  ['Confirm how many people are affected, whether work is blocked, and the next business deadline before assigning priority.', 'I will confirm who is affected and how urgently work needs to resume so we can prioritize your ticket appropriately.'],
  ['Record symptoms, check service status, perform safe diagnostics, and confirm recovery with the requester.', 'I have logged the issue. I will check the symptoms and try a safe fix or workaround, then update you.'],
  ['Record the widespread impact, engage the incident team immediately, and provide coordinated updates.', 'We have raised an urgent incident and engaged the response team. We will keep you informed as investigation progresses.'],
  ['Confirm approval, licensing, and requirements, then agree a fulfillment schedule.', 'Your request is logged. I will confirm the required approvals and arrange fulfillment with you.'],
  ['Verify identity through an approved channel before resetting passwords, unlocking accounts, or recovering MFA.', 'I can help restore access. First we will verify your identity using the approved recovery process.'],
  ['Acknowledge the disruption, explain the next step clearly, and agree when or how to provide an update.', 'I understand this is affecting your work. I will investigate and update you through our agreed contact channel.'],
  ['Assess impact and urgency, handle urgent high-impact work first, and monitor the remaining service targets.', 'We have prioritized your ticket based on its impact and urgency and will keep you updated on progress.'],
  ['Ask the user to stop interacting, preserve relevant evidence, and escalate promptly to security.', 'Thank you for reporting this. Please stop interacting with the suspicious content; security will help guide the next steps.']
];
playbook.forEach((entry, i) => { [entry.action, entry.response] = generalAdvice[i]; });
// General issue-type guidance: no active session answer keys are exposed here.
for (const original of originalScenarios) {
  playbook.push({ name: original.category + ' support', tag: original.category,
    body: 'Use this approach when the reported situation matches this type of issue. Confirm the actual scope and urgency before choosing a priority.',
    action: original.guidance, response: original.communications[original.correctMessage] });
}
