#!/usr/bin/env bash
set -euo pipefail
STATE=/var/lib/keycloak-demo
if [[ ${1:-} == "" ]]; then
  read -r -p 'Paste the client website HTTPS URL: ' INPUT
else
  INPUT=$1
fi
# Accept only an exact HTTPS origin, optionally with one trailing slash.
ORIGIN=$(python3 - "$INPUT" <<'PY'
import re,sys
from urllib.parse import urlsplit
s=sys.argv[1].strip().rstrip('/')
p=urlsplit(s)
if p.scheme!='https' or not p.hostname or not re.fullmatch(r'[a-zA-Z0-9.-]+',p.hostname) or p.username or p.password or p.path or p.query or p.fragment or not re.fullmatch(r'https://[A-Za-z0-9.-]+(?::[0-9]+)?', s):
    sys.exit('Use the exact HTTPS root URL printed by the client scenario, without a path or wildcard.')
try: port=p.port
except ValueError: sys.exit('Invalid port.')
print('https://' + p.hostname + (f':{port}' if port and port != 443 else ''))
PY
)
[[ -f "$STATE/ready" ]] || { echo "Start Keycloak first."; exit 1; }
# Local admin CLI; the administrator password never goes to the client machine.
KC=(docker exec keycloak-demo /opt/keycloak/bin/kcadm.sh)
CFG="/tmp/kcadm-demo-$$.config"
trap 'docker exec keycloak-demo rm -f "$CFG" >/dev/null 2>&1 || true' EXIT
"${KC[@]}" config credentials --config "$CFG" --server http://127.0.0.1:8080 --realm master \
  --user admin --password "$(cat "$STATE/admin-password")"
ID=$("${KC[@]}" get clients --config "$CFG" -r demo -q clientId=demo-website | python3 -c 'import sys,json; a=[x for x in json.load(sys.stdin) if x["clientId"]=="demo-website"]; assert len(a)==1; print(a[0]["id"])')
"${KC[@]}" update "clients/$ID" --config "$CFG" -r demo \
  -s enabled=true -s "redirectUris=[\"$ORIGIN/\"]" -s "webOrigins=[\"$ORIGIN\"]" \
  -s "attributes={\"pkce.code.challenge.method\":\"S256\",\"post.logout.redirect.uris\":\"$ORIGIN/\"}"
# Verify the values actually persisted.
"${KC[@]}" get "clients/$ID" --config "$CFG" -r demo | python3 -c '
import sys,json
a=json.load(sys.stdin); o=sys.argv[1]
assert a["enabled"] and a["publicClient"] and a["standardFlowEnabled"]
assert a["redirectUris"]==[o+"/"] and a["webOrigins"]==[o]
assert a["attributes"]["pkce.code.challenge.method"]=="S256"
assert a["attributes"]["post.logout.redirect.uris"]==o+"/"
' "$ORIGIN"
echo "Registered and verified client URL: $ORIGIN/"
echo "Keycloak URL to paste into the website: $(cat "$STATE/url")"
