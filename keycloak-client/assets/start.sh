#!/usr/bin/env bash
set -euo pipefail
DIR=/opt/keycloak-client
NAME=keycloak-demo-website
exec 9>/tmp/keycloak-client-start.lock
flock 9
for ((i=0;i<120;i++)); do
  ready=true
  for f in Dockerfile package.json server.mjs index.html app.js style.css; do
    [[ -s "$DIR/$f" ]] || ready=false
  done
  $ready && break
  sleep 1
done
$ready || { echo "Scenario assets are missing."; exit 1; }
if ! docker info >/dev/null 2>&1; then systemctl start docker; fi
if ! docker container inspect "$NAME" >/dev/null 2>&1; then
  echo "Building client website (downloads Node.js and keycloak-js)..."
  docker build -t keycloak-demo-website:1.0 "$DIR"
  docker run -d --name "$NAME" -p 3000:3000 keycloak-demo-website:1.0
elif [[ "$(docker inspect -f '{{.State.Running}}' "$NAME")" != true ]]; then
  docker start "$NAME"
fi
for ((i=0;i<60;i++)); do
  if curl -fsS --max-time 3 http://127.0.0.1:3000/health >/dev/null && curl -fsS --max-time 3 http://127.0.0.1:3000/vendor/keycloak.js >/dev/null; then
    echo "Website ready: $(sed 's/PORT/3000/g' /etc/killercoda/host)"
    exit 0
  fi
  sleep 2
done
docker logs --tail 100 "$NAME"
exit 1
