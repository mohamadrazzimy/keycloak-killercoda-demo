#!/usr/bin/env bash
set -euo pipefail
for i in $(seq 1 120); do
  if [ -f /opt/keycloak-client/start.sh ]; then
    bash /opt/keycloak-client/start.sh > /tmp/keycloak-client-setup.log 2>&1
    exit $?
  fi
  sleep 1
done
echo "Timed out waiting for scenario assets" >&2
exit 1
