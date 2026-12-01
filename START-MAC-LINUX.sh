#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo 'Install Node.js 22.13 or newer (recommended Node 24 LTS) from https://nodejs.org/'; exit 1
fi
node -e "const [major,minor]=process.versions.node.split('.').map(Number);if(major<22||(major===22&&minor<13)){console.error('Node.js 22.13+ required');process.exit(1)}"
if [ ! -d node_modules/express ]; then npm install; fi
printf 'Open http://localhost:3000 in your browser\n'
npm start
