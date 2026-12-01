# Account update

Both roles now require a sign-in name and password. Create accounts and manage passwords in the website. See [ACCOUNT-ACCESS.md](ACCOUNT-ACCESS.md), including how to activate old learner profiles without losing results.

# SERVE-X — IT Service Management Simulation System

**IT 314: Web Systems and Technologies — Final Project 2026**  
Academic track: **System Management (SM)**

A working, offline-capable **local web application** for practicing IT service desk decisions. Learners receive realistic tickets, assess **impact + urgency**, choose a course of action, select professional customer communication, and are graded using a simulated **SLA clock**. Instructors can review practice rounds on the same installation.

## Start in Windows (easiest)

1. Install **Node.js 22.13+** (recommended: **Node.js 24 LTS**), from https://nodejs.org/. Download the LTS installer and leave **Add to PATH** checked. Check with `node -v` and `npm -v` in a *new* terminal.
2. Extract **the entire ZIP** to a regular folder, such as `C:\Dev\SERVE-X`. Do not run the `.bat` inside the ZIP preview.
3. Double-click **`START-WINDOWS.bat`**. On first launch it downloads Express via `npm install`, creates the SQLite database automatically, and opens the browser.
4. If the browser doesn't open automatically, visit **http://localhost:3000**.
5. **Keep the black terminal window open** while using SERVE-X. Press **Ctrl+C** to stop it.

**Important:** A working internet connection is needed only for the initial `npm install` (unless dependencies are already installed). Normal localhost use does not need an internet connection.

## Start in PowerShell / VS Code terminal

```powershell
cd C:\Dev\SERVE-X
npm install
npm start
```

Then open **http://localhost:3000**.

## Start on macOS or Linux

```bash
cd /path/to/SERVE-X
chmod +x START-MAC-LINUX.sh
./START-MAC-LINUX.sh
```

## What works

- Separate local learner profiles; practice data is saved in SQLite.
- Six simulated cases including company-wide outage, suspicious email, PC failure, password recovery, slow VPN, and installation request.
- Assess the impact and urgency of each ticket; priority matrix teaches P1–P4.
- Choose proper incident action and a professional user response.
- Backend-calculated 100-point score with individualized rationale and coaching feedback.
- SLA deadlines and a simulation clock; ticket ordering matters. The optional **Advance clock 10 min** action increases time pressure.
- Dashboard, queue/filter/search, skill report, knowledge base, and local instructor overview.
- Works on desktop and mobile screen sizes.
- Error handling, server-side validation, persistent sessions, built-in automated tests.

## Practice round demo

1. Create a learner account with a unique sign-in name, password, and optional class section.
2. Click **Launch simulation**.
3. In **Ticket queue**, open the company-wide outage first (or deliberately choose a low-priority ticket to demonstrate the SLA consequences).
4. Select impact, urgency, action, and the best message, then submit.
5. Review individual feedback and the score. Continue through all six tickets.
6. Click **Finish simulation** to save the completed round.
7. Open **Performance** and **Instructor view** for analytics and the leaderboard.
8. Choose **Start another simulation** for another practice round.

## Data and safety

- DB file: `data/servex.sqlite`, created on startup. Data remains between launches.
- To reset: stop the server, then delete `data/servex.sqlite` and, if present, `data/servex.sqlite-wal` and `data/servex.sqlite-shm`. Restart. This **deletes all locally saved data**.
- No external email/SMS, actual IT systems, AI calls, or real ticket queues are connected.
- This project is an **educational demo**. Learner records require account authentication; the instructor view requires instructor access. **Do not publish this version publicly or enter real users' sensitive information.** Add authentication, authorization, CSRF protection, and secure deployment configuration before any real multi-user use.
- SQLite uses the built-in `node:sqlite` module. Node.js 22 can print an *ExperimentalWarning* about this module, which is a warning rather than an error. Node.js 24 is recommended.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `node is not recognized` | Install Node.js 24 LTS and restart the terminal. |
| `Cannot find module 'express'` | Run `npm install` from the project folder. |
| Browser cannot open localhost | Keep `npm start` running; use the exact URL printed in the console. |
| Port 3000 is already in use | Stop the other app or run `set PORT=3001 && npm start` (CMD) or `$env:PORT=3001; npm start` (PowerShell). |
| SQLite permission error | Unzip to a writable folder, not `Program Files`. |
| You see old data | This is expected persistence; see reset instructions above. |
| Need to run tests | Run `npm test` and `npm run check`. |

## Project structure

```text
SERVE-X/
├── START-WINDOWS.bat         one-click Windows launcher
├── START-MAC-LINUX.sh        macOS/Linux launcher
├── package.json              npm scripts and Express dependency
├── .env.example              optional runtime settings (read docs)
├── README.md                 quick setup and operation
├── server/
│   ├── index.js              Express API and HTTP server
│   ├── store.js              SQLite schema and persistence
│   ├── logic.js              prioritization, grading, SLA logic
│   └── scenarios.js          scenarios, answer keys, playbook
├── public/
│   ├── index.html            app shell
│   ├── styles.css            responsive interface
│   ├── app.js                client navigation and interactions
│   └── favicon.svg           brand icon
├── tests/
│   └── logic.test.js         automated grading tests
├── docs/
│   ├── TECHNICAL_DOCUMENTATION.md
│   ├── DEMO_PRESENTATION.md
│   └── REQUIREMENTS_CHECKLIST.md
└── data/
    └── README.txt            database guidance
```

For the rubric, see `docs/REQUIREMENTS_CHECKLIST.md`. For API explanations and design, see `docs/TECHNICAL_DOCUMENTATION.md`.
