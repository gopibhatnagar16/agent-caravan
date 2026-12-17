#!/bin/bash
cd "$(dirname "$0")"
PORT=8000
while lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; do PORT=$((PORT+1)); done
echo "Caravan showcase is running at http://localhost:$PORT"
echo "Keep this window open while presenting. Close it to stop."
(sleep 1; open "http://localhost:$PORT/") &
exec python3 -m http.server $PORT --bind 127.0.0.1
