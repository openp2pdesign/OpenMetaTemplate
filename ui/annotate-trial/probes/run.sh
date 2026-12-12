#!/bin/bash
# Runs a probe against the app on port 3100 with the platform's test harness:
#   PLATFORM=<platform checkout> ui/annotate-trial/probes/run.sh ui/annotate-trial/probes/p1.js
# p1.js first (signs up tester1 and userb, makes the project, writes state.json), then p3.js, p4.js.
T="${PLATFORM:?set PLATFORM to the platform checkout}/tests"
export NODE_PATH="$T/node_modules:$T" BASE="${BASE:-http://localhost:3100}"
exec node "$@"
