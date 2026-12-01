# Scenario rotation and knowledge base update

- Each round still contains six tickets: Application, Security, Hardware, Identity & Access, Network, and Software.
- Each type now has its original scenario plus five new scenarios: 36 total.
- On a fresh installation, the first six new rounds use all 36 scenarios without repeats. The rotation is shared across learner profiles on this installation.
- Later cycles shuffle each type independently. Each variant appears once per six-round cycle, and a type cannot repeat its previous round's scenario at a cycle boundary.
- A new round reserves its six scenarios immediately, including when other learners have unfinished rounds. Resuming a round does not advance the rotation. An abandoned round keeps its reservation.
- Existing rounds retain their original six tickets and saved scores. If any rounds already exist when updating, the rotation begins with the first new variant so the originals are not immediately repeated.
- Refreshing the browser or restarting the server preserves both the selected tickets and the remaining rotation.
- Every knowledge-base article now includes a recommended action and example user response. Six additional support articles cover the six issue categories.

## Apply the update

Stop the server with Ctrl+C, start it again with `npm.cmd start`, and refresh your browser with Ctrl+F5. Finish an existing round to start a new one with the new scenarios. No new packages are required. Do not delete your database.

## Checks

Run `npm.cmd test` and `npm.cmd run check` from the SERVE-X folder. Tests cover the full API round, scenario content, rotation cycles and boundaries, cross-profile selection, session persistence, grading, rejection of unassigned tickets, and migration of existing rounds.
