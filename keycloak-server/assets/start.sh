#!/usr/bin/env bash
set -euo pipefail
DIR=/opt/keycloak-server
NAME=keycloak-demo
IMAGE=quay.io/keycloak/keycloak:26.8.4
STATE=/var/lib/keycloak-demo
mkdir -p "$STATE"
chmod 700 "$STATE"
exec 9>"$STATE/start.lock"
flock 9
for i in $(seq 1 120); do
  [[ -s "$DIR/realm-export.json" ]] && break
  sleep 1
done
[[ -s "$DIR/realm-export.json" ]] || { echo "Missing realm-export.json"; exit 1; }
KC_URL=$(sed 's/PORT/8080/g' /etc/killercoda/host | tr -d '\r\n')
KC_URL=${KC_URL%/}
[[ "$KC_URL" =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?$ ]] || { echo "Unexpected Killercoda URL: $KC_URL"; exit 1; }
printf '%s\n' "$KC_URL" > "$STATE/url"
if [[ ! -s "$STATE/admin-password" ]]; then
  umask 077
  python3 -c 'import secrets; print(secrets.token_hex(16))' > "$STATE/admin-password"
fi
if ! docker info >/dev/null 2>&1; then systemctl start docker; fi
if ! docker container inspect "$NAME" >/dev/null 2>&1; then
  echo "Pulling and starting Keycloak $IMAGE"
  docker run -d --name "$NAME" -p 8080:8080 \
    -e KC_BOOTSTRAP_ADMIN_USERNAME=admin \
    -e KC_BOOTSTRAP_ADMIN_PASSWORD="$(cat "$STATE/admin-password")" \
    -e KC_HOSTNAME="$KC_URL" \
    -e KC_PROXY_HEADERS=xforwarded \
    -v "$DIR/realm-export.json:/opt/keycloak/data/import/demo-realm.json:ro" \
    "$IMAGE" start-dev --import-realm
elif [[ "$(docker inspect -f '{{.State.Running}}' "$NAME")" != true ]]; then
  docker start "$NAME"
fi
echo "Waiting for realm discovery (first startup may take several minutes)..."
for ((i=0;i<180;i++)); do
  if doc=$(curl -fsS --max-time 5 http://127.0.0.1:8080/realms/demo/.well-known/openid-configuration 2>/dev/null) &&
     printf '%s' "$doc" | python3 -c 'import json,sys; assert json.load(sys.stdin)["issuer"] == sys.argv[1] + "/realms/demo"' "$KC_URL" 2>/dev/null; then
    touch "$STATE/ready"
    echo "Keycloak is ready. URL: $KC_URL"
    exit 0
  fi
  if [[ "$(docker inspect -f '{{.State.Running}}' "$NAME")" != true ]]; then
    echo "Keycloak stopped unexpectedly."
    docker logs --tail 100 "$NAME"
    exit 1
  fi
  sleep 2
done
echo "Timed out waiting for Keycloak discovery / correct issuer."
docker logs --tail 100 "$NAME"
exit 1
