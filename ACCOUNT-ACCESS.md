# Name and password accounts

Both Learner and Instructor now sign in on the website with a unique sign-in name and a password. Names are case-insensitive; passwords are case-sensitive and must contain 8–128 characters. Passwords are stored as salted scrypt hashes, never plain text. No new packages are needed.

## Start using the update

Restart the server with `npm.cmd start` from SERVE-X and refresh the browser with Ctrl+F5. Account and password creation are now website forms; do not run the old terminal password command.

## Instructor registration

Choose Instructor, then **New Instructor? Create an account**. Enter a unique sign-in name, your chosen password, and password confirmation. Registration signs you into Instructor View immediately. No existing instructor password, approval, or terminal command is required. The form remains available even when other instructors already exist.

Instructor self-registration is open to anyone using this installation. It does not verify whether the person is actually a teacher. Learner accounts still cannot access Instructor View; a person who separately registers as an instructor receives instructor access. Existing instructor accounts continue to work.

## Learners

Choose Learner, then **New learner? Create an account**. Enter a unique name, optional section, password, and password confirmation. Later, sign in using that name and password. Learners can access only their own profile, history, and sessions; Instructor View and account administration are blocked by the server.

## Existing learner profiles and forgotten learner passwords

Older password-free profiles and their results are kept. They are not publicly claimable by name alone. An instructor signs in and opens **Account settings → Activate or recover a learner account**, selects the profile, supplies its sign-in name and new password, and confirms their own instructor password. Share the learner credentials privately. The learner can then change the password in Account settings. This preserves all existing rounds and scores and invalidates old sessions when recovering an account.

## Account settings and sign-out

Both roles can change their password in Account settings by entering their current password and confirming the new one. Use Sign out before sharing the browser. Login sessions expire after eight hours and end when the server restarts; account records and simulation results remain. There is no email reset service. This remains a local classroom application bound to 127.0.0.1.

## Validation

`npm.cmd test` covers registration and validation, password login/change/reset, cookie protection, cross-origin rejection, rate limits, role spoofing, other-learner record access, instructor-only account creation, legacy profile activation, saved rounds across restart, and simulation behavior. Browser checks verify role selection and the learner/instructor forms. Tests use separate databases.
