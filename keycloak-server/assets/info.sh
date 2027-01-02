#!/usr/bin/env bash
set -euo pipefail
STATE=/var/lib/keycloak-demo
if [[ ! -f "$STATE/ready" ]] || ! curl -fsS --max-time 5 http://127.0.0.1:8080/realms/demo/.well-known/openid-configuration >/dev/null; then
  echo "Keycloak is not ready yet. Check: tail -n 40 /tmp/keycloak-server-setup.log"
  exit 1
fi
URL=$(cat "$STATE/url")
printf '\nKeycloak URL: %s\nAdmin Console: %s/admin/\n' "$URL" "$URL"
printf 'Admin username: admin\nAdmin password: %s\n' "$(cat "$STATE/admin-password")"
printf 'Realm: demo\nClient ID: demo-website\nOIDC discovery: %s/realms/demo/.well-known/openid-configuration\n' "$URL"
