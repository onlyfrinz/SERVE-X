# SERVE-X — Technical Documentation

## 1. Project overview

**SERVE-X (IT Service Management Simulation System)** is a local educational web application that lets IT and Service Management students practice decisions from an IT service desk. It addresses the learning gap identified in the group's proposal: students may know incident management, prioritization, escalation, and SLA theory but have limited opportunities to apply them to competing requests. The core learning sequence is **Theory → Scenario → Decision → Action → Result → Feedback**.

**Target users:** IT and Service Management students (primary); aspiring service desk/technical support personnel (secondary); instructors (optional, local demonstration). **Track:** System Management (SM).

## 2. Scope and constraints

Included: simulated incident queue, priority assessment, escalation and response action choices, customer messages, SLA outcomes, score and feedback, student profile history, performance dashboard, playbook, instructor dashboard. Not included: actual ITSM integrations, password-based account management, live helpdesk tickets, true real-time timers, real-world SLA policies, or remote multi-user deployment. Scores and SLA targets are authored **teaching rules**, not a standardized ITIL certification assessment.

## 3. System architecture

```text
  Learner or instructor
            |
            v
  Browser (HTML + CSS + vanilla JavaScript)
            | JSON over HTTP (fetch)
            v
  Node.js / Express API server
            |-- input validation + error handling
            |-- scenarios.js: simulated cases and reference notes
            |-- logic.js: priority matrix, grading and SLA rules
            |-- store.js: persistent state via parameterized SQL
            v
  SQLite local database (data/servex.sqlite)
```

**Technology stack**
- Frontend: HTML5, CSS3, plain JavaScript. Responsive, no UI library or CDN required.
- Backend: Node.js 22.13+ with Express 5.
- Persistence: built-in `node:sqlite` (`DatabaseSync`), with foreign keys and WAL mode.
- Testing: Node.js built-in `node:test` module, plus optional API integration tests.
- Deployment: local server at `localhost:3000` for an educational classroom demo.

## 4. Functional modules

| Module | User action | Backend / data operation |
| --- | --- | --- |
| Learner profile | Create/select learner | `profiles` table; localStorage remembers selected ID |
| Training dashboard | View progress, status and queue | GET session and computed score |
| Ticket queue | Search/filter/open tickets | Scenario data joined with scored decision records |
| Ticket assessment | Set impact, urgency, action, customer message | Server checks inputs and grades outcome |
| SLA simulation | Prioritize ticket order, optionally advance clock | Saves virtual minutes, checks deadlines |
| Feedback | Review points, suggested actions and rationale | Stored decision feedback JSON |
| Performance | See percentage, scoring breakdown and history | Student's own session records |
| Playbook | Read practical ITSM reference notes | Static training content from backend |
| Instructor view | Compare learner results and completed sessions | Aggregate SQLite queries |

## 5. Database design

### `profiles`
- `id` TEXT PRIMARY KEY — UUID
- `name` TEXT NOT NULL
- `section` TEXT NOT NULL DEFAULT empty string
- `created_at` TEXT — ISO 8601 timestamp

### `sessions`
- `id` TEXT PRIMARY KEY — UUID
- `profile_id` TEXT REFERENCES profiles(id)
- `status` TEXT (`active` or `finished`)
- `clock` INTEGER — simulated minutes since beginning
- `created_at`, `finished_at` TEXT

### `decisions`
- `id` TEXT PRIMARY KEY — UUID
- `session_id` TEXT REFERENCES sessions(id)
- `ticket_id` TEXT — scenario key such as `INC-1001`
- `impact`, `urgency`, `action`, `message_index`, `predicted_priority` — selected values
- `score` INTEGER — up to 100
- `met_sla` INTEGER 0/1
- `finished_at` INTEGER — virtual minute when processed
- `feedback` TEXT — JSON grading rationale
- `created_at` TEXT

Constraint `UNIQUE(session_id,ticket_id)` prevents repeated grading of one ticket in one round. The server uses SQL parameters and transactions when it records decisions and updates the clock.

## 6. Priority matrix

| Impact \ Urgency | High | Medium | Low |
| --- | --- | --- | --- |
| High | P1 | P2 | P3 |
| Medium | P2 | P3 | P4 |
| Low | P3 | P4 | P4 |

The correct priority and SLA target are revealed to the learner **after** they submit an assessment. Training SLA deadlines are counted from simulation minute 0: **P1 25 min, P2 50 min, P3 90 min, P4 150 min**. Ticket handling advances time by a scenario-specific fixed effort. The learner may process tickets in any order; leaving a critical ticket waiting risks missing its SLA.

### Scoring per ticket, 100 points

| Criterion | Points |
| --- | ---: |
| Correct impact | 15 |
| Correct urgency | 15 |
| Correct derived priority | 10 |
| Correct action / escalation decision | 25 |
| Correct customer communication | 20 |
| Meet simulated SLA | 15 |
| **Total** | **100** |

The teacher or team may edit `server/scenarios.js` (answer keys and efforts) and `server/logic.js` (matrix/weights). Changes to tickets do not retroactively rewrite saved decisions. The graded feedback after submission includes the correct values and scenario rationale.

## 7. REST API

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | Service health status |
| GET | `/api/config` | Visible action choices, SLAs, dimensions |
| GET | `/api/playbook` | Learning content |
| GET | `/api/profiles` | Profiles for local learner switching |
| POST | `/api/profiles` | Create profile: `{ "name": "Alex Cruz", "section": "BSIT 3A" }` |
| GET | `/api/profiles/:id` | Profile + round history |
| POST | `/api/sessions` | Start/resume: `{ "profileId": "..." }` |
| GET | `/api/sessions/:id` | Queue, scores, decisions, current clock |
| POST | `/api/sessions/:id/decisions` | Submit `{ "ticketId", "impact", "urgency", "action", "messageIndex" }` |
| POST | `/api/sessions/:id/advance` | Increase virtual time: `{ "minutes": 10 }` |
| POST | `/api/sessions/:id/finish` | Finish when all cases assessed |
| GET | `/api/instructor/overview` | Local learner summaries and leaderboard |

**Security boundary:** This project is a *trusted local classroom demo*, not a production identity/security platform. The API is intentionally accessible on the local machine, with no login or authorization. Never expose it publicly without implementing authentication, student-level authorization, instructor roles, input abuse controls, CSRF protection for cookie-based auth, HTTPS, logging, and secure hosting. The server binds to `127.0.0.1` so it is only reachable from the same computer by default. Do not change this to a public interface without security controls.

## 8. Error handling and validation

The backend rejects malformed JSON, invalid choices, unknown ticket IDs, duplicate submissions, finished-session changes, missing profiles, and finishing a round early. Most rejected inputs receive clear JSON error responses with HTTP 400, 404 or 409. User-provided profile fields are escaped on the frontend before insertion into HTML.

## 9. Development and verification

Run `npm run check` to check JavaScript syntax, and `npm test` for unit and API checks. Manually verify: creating a profile; starting a round; choosing correct and incorrect responses; checking both met and missed SLA outcomes; refreshing/restarting and verifying persistence; finishing the round; and opening the instructor dashboard.

## 10. Future enhancements

Production login with learner/instructor authorization; instructor-created cases; configurable grading; exported CSV/PDF student reports; detailed audit logs; richer branching troubleshooting questions; optional realistic timer; integration with a real LMS; cloud deployment with authenticated PostgreSQL. These are potential upgrades, **not features currently implemented**.
