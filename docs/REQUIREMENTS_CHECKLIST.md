# IT 314 Requirements and Rubric Alignment

Built from the supplied **IT 314 Final Project Guidelines 2026**, **IT 314 Final Project Rubrics**, and **SERVE-X Project Proposal**. This checklist describes features **implemented in the package**, not a guarantee of any particular score.

## Mandatory guidelines

| Requirement from course materials | SERVE-X evidence |
| --- | --- |
| Exactly three group members | Presentation template divides roles across 3 members; add actual names |
| Clearly defined roles | Fill in roles in `docs/DEMO_PRESENTATION.md` |
| Fully functional frontend and backend | Static browser UI served from `public/` and Express REST API in `server/` |
| HTML / CSS / JavaScript | `public/index.html`, `public/styles.css`, `public/app.js` |
| Node.js + Express.js backend | `server/index.js` and npm package |
| API and data handling | REST API + SQLite tables in `server/store.js` |
| Responsive design | CSS breakpoints for tablets and phones |
| Modern features aligned with academic track | Live dashboard-like statistics, simulated ticket queue, performance charts, reports, and learner analytics |
| Real-world relevance and creativity | IT service desk decision-making, escalation, feedback, and simulated SLAs |
| Actual face-to-face demo, 10 min max | `docs/DEMO_PRESENTATION.md` includes timed outline |
| All members present and participate | Divide the 3 sections among the 3 actual members |
| Formal attire | Group responsibility on presentation day |
| Final folder and documentation submission | Submit ZIP + the documentation files, per your class instructions |
| Group metadata and links in Google Sheet by Dec 5, 2026 | Group must complete the school submission Sheet manually |

The school guideline lists **December 1–5, 2026** as the project duration/submission period and **December 5, 2026** as the Google Sheet completion deadline. Verify your instructor's current announcements before submission.

## Rubric (100 points)

1. **Website Functionality — 30 pts:** ticket decisions, backend scoring, complete API, SQLite session persistence, validation/error feedback.
2. **Design / Usability / Responsiveness — 20 pts:** cohesive dark UI, accessible labels, clear navigation, search/filter, responsive layout.
3. **Creativity & Innovation — 15 pts:** multi-ticket simulation, virtual SLA time-pressure, case-by-case feedback and scoring.
4. **Academic Track Relevance — 15 pts:** service desk training fits System Management (SM) incident/request/response workflows.
5. **Technical Implementation — 10 pts:** organized HTML/CSS/JS, Express, SQLite, documented architecture/tests.
6. **Presentation and Demonstration — 10 pts:** a timed 3-person demo script and explanatory Q&A are included; live preparation must be completed by your group.

## Before submission — manual tasks for the group

- [ ] Verify that your official academic track is **System Management (SM)**. Adjust the documentation only if different.
- [ ] Fill in the three **real** names, assigned roles, group and section.
- [ ] Present the **running website**, rather than screenshots alone.
- [ ] Run `npm run check`, `npm test`, and manual browser tests on the actual demonstration laptop.
- [ ] Check mobile responsiveness with browser resize.
- [ ] Make sure the laptop can run localhost without using a campus Wi-Fi connection after initial install.
- [ ] Explain the simulated SLA clock honestly; it is **not** a real-world SLA tracker.
- [ ] Do not publish a version without learner/instructor access controls.
- [ ] Submit files and documentation links through the assigned class Google Sheet by the deadline.
