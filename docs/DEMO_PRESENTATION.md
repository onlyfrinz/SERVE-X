# SERVE-X — 10-minute Face-to-Face Demo Guide

**Required presentation:** 3 members, formal attire, actual running website. Replace names below with your actual group members. Aim for 8–9 minutes to leave a buffer for questions.

## Before the panel

- At least 15 minutes before presenting, extract project, run `START-WINDOWS.bat`, open http://localhost:3000, and verify the server is running.
- Create one demo learner profile. For a clean demo, use a new profile or reset the database ahead of time (not in the middle of your presentation).
- Prepare a second browser size (e.g., phone-width browser DevTools) for responsiveness demonstration.
- Keep the terminal open. Be able to explain `server/index.js`, `server/logic.js`, and `server/store.js`.

## Member 1 — Introduction and problem (0:00–2:00)

“Good day. We are Group [number], and our project is SERVE-X, an IT Service Management Simulation System. I'm [name], responsible for [role]. My teammates are [names and roles].

We developed SERVE-X because students can study incident management and service level agreements in lectures, but it can still be difficult to apply those concepts to real service desk situations. For example, when four users report issues at once, which one should be prioritized? Who should be escalated to? How should we communicate with the person who reported the issue?

Our project creates a safe practice environment, where learners can make those decisions and learn from the consequences without affecting a real company. It's aligned with the System Management track.”

**Show:** Dashboard / training workflow and statistics.

## Member 2 — Live simulation and implementation (2:00–5:30)

“I'll show how the website works. First, we create a learner profile and launch a new simulation. The system opens a queue with six realistic situations, including a major system outage, a suspicious email, a workstation failure, and an account recovery request.

I'll select the company-wide system outage. The description tells us 50 employees cannot process orders. Because the impact is high and the urgency is high, I'll select both as High. The system's priority matrix interprets this as P1. Next, I'll choose to escalate the issue and send a clear update to users, rather than ignoring the outage.

When I submit, the backend grades the decision and explains why. The ticket becomes completed, and its handling time is added to our simulated clock. A ticket has an SLA deadline, so the order we choose matters. I'll also show the option to advance time, which can cause SLA targets to be missed.

On the technical side, our frontend uses HTML, CSS, and JavaScript. It sends JSON requests to an Express backend on Node.js. A local SQLite database saves learner profiles, sessions, and decision results. This means the scores remain saved after we refresh the browser or restart the server.”

**Show:** Start simulation → Queue → Open P1 outage → choose High/High → Escalate → first communication option → Submit → feedback; briefly show another ticket and the 'Advance clock 10 min' button.

## Member 3 — Analytics, responsiveness, and value (5:30–8:30)

“SERVE-X is not only a ticketing interface. It is a learning platform. Our Performance page displays the learner's average score, tickets completed, SLA success, and feedback for each decision. The Knowledge Base explains prioritization, incidents, escalation, secure password recovery, and good user communication.

We also included an Instructor view for classroom demonstration. It displays learner profiles, completed rounds, and their best performance, so a teacher can compare training outcomes on this local installation. This prototype does not have separate account logins, so the instructor view is intended only for a supervised local demo.

Finally, the interface works on desktop and smaller screens. We used a sidebar layout, clear priority colors, responsive tables, form validation, and helpful error messages. In short, SERVE-X connects what students learn in theory to practical decisions: scenario, decision, action, result, and feedback.”

**Show:** Performance → Knowledge Base → Instructor View → narrow the browser for responsive layout.

## Closing (8:30–9:00)

“SERVE-X helps users practice prioritizing incidents, choosing appropriate actions, communicating clearly, and understanding the consequences of an SLA deadline. We believe learning by doing is especially useful for students preparing for IT support roles. Thank you. We're ready for questions.”

## Anticipated panel questions

**Q: Why did you choose SERVE-X?**  
A: We wanted to address the gap between textbook understanding of IT service management and decisions made in practical service desk situations.

**Q: What makes it a simulation rather than a basic ticket list?**  
A: Learners choose the order of cases, evaluate impact and urgency, decide an action and customer message, and receive server-generated scores and SLA feedback after each decision.

**Q: Where is the backend?**  
A: `server/index.js` exposes Express endpoints. `server/logic.js` grades responses, and `server/store.js` writes learner/session/decision records to SQLite.

**Q: How do you set a ticket's priority?**  
A: We combine impact and urgency using a predefined matrix. In our model, High impact + High urgency results in a P1 priority.

**Q: Is the SLA a live countdown?**  
A: No. It is a **virtual simulation clock** that moves forward with each assessment, with an optional 10-minute fast-forward. That makes SLA consequences repeatable in a class demonstration.

**Q: Can teachers log in securely?**  
A: Not in this local classroom prototype. The instructor overview is a demo feature. Authentication and authorization would be required before real deployment.

**Q: What database does it use?**  
A: SQLite, using Node's built-in `node:sqlite` interface; persistent tables hold student profiles, practice rounds, and graded ticket decisions.

**Q: What could you add in future?**  
A: Teacher-customized scenarios, secure logins, CSV exports, adaptive case difficulty, and LMS integration.

**Q: Does your app send real IT support requests?**  
A: No. It deliberately uses realistic **simulated** cases so learners can practice without touching actual workplace systems.
