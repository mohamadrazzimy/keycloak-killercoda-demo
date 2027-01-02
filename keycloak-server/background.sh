#!/usr/bin/env bash
set -euo pipefail
for i in $(seq 1 120); do
  if [ -f /opt/keycloak-server/start.sh ]; then
    bash /opt/keycloak-server/start.sh > /tmp/keycloak-server-setup.log 2>&1
    exit $?
  fi
  sleep 1
done
echo "Timed out waiting for scenario assets" >&2
exit 1
