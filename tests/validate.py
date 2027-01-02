"""Offline scenario validation and real local static HTTP server smoke test."""
from pathlib import Path
import json
import re
import socket
import subprocess
import time
import urllib.request
import urllib.error
from html.parser import HTMLParser
import tempfile
import shutil

ROOT = Path(__file__).resolve().parents[1]
for name in ('keycloak-server', 'keycloak-client'):
    scenario = ROOT / name
    spec = json.loads((scenario / 'index.json').read_text())
    details = spec['details']
    assert details['intro']['background'] == 'background.sh'
    for item in [details['intro'], *details['steps'], details['finish']]:
        for key in ('text', 'background'):
            if key in item:
                assert (scenario / item[key]).is_file(), item
    for asset in details['assets']['host01']:
        assert (scenario / 'assets' / asset['file']).is_file(), asset
        assert asset['target'] == f'/opt/{name}/'
    for shell in scenario.rglob('*.sh'):
        subprocess.run(['bash', '-n', shell], check=True)
print('PASS: scenario schemas, asset paths and Bash syntax')

realm = json.loads((ROOT / 'keycloak-server/assets/realm-export.json').read_text())
client = realm['clients'][0]
assert realm['realm'] == 'demo'
assert client['clientId'] == 'demo-website' and not client['enabled']
assert client['publicClient'] and client['standardFlowEnabled']
assert not client['implicitFlowEnabled'] and not client['directAccessGrantsEnabled']
assert not client['redirectUris'] and not client['webOrigins']
assert client['attributes']['pkce.code.challenge.method'] == 'S256'
users = {u['username']: u for u in realm['users']}
assert users['alice']['realmRoles'] == ['demo-user']
assert set(users['bob']['realmRoles']) == {'demo-user', 'demo-admin'}
print('PASS: realm JSON, client safety defaults and role assignments')

assets = ROOT / 'keycloak-client/assets'
for javascript in ('server.mjs', 'app.js'):
    subprocess.run(['node', '--check', assets / javascript], check=True)
class IDs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key == 'id':
                assert value not in self.ids, f'Duplicate id: {value}'
                self.ids.add(value)
parser = IDs()
parser.feed((assets / 'index.html').read_text())
for id_ in re.findall(r"\$\('([^']+)'\)", (assets / 'app.js').read_text()):
    assert id_ in parser.ids, f'Missing DOM element: {id_}'
print('PASS: JavaScript syntax and DOM references')

# Make a temporary mock adapter ONLY for testing the server's static file routing.
# It is not present in the delivered app, and is not an authentication test.
with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
    tmp = Path(tmp)
    for f in ['server.mjs','index.html','app.js','style.css']:
        shutil.copy(assets / f, tmp / f)
    vendor = tmp / 'node_modules/keycloak-js/lib'
    vendor.mkdir(parents=True)
    (vendor / 'keycloak.js').write_text('export default class TestOnly {}')
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        port = s.getsockname()[1]
    import os
    proc = subprocess.Popen(['node', str(tmp/'server.mjs')], env={**os.environ, 'PORT': str(port)}, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    base = f'http://127.0.0.1:{port}'
    def get(path):
        return urllib.request.urlopen(base + path, timeout=3)
    try:
        for _ in range(50):
            try:
                with get('/health') as r:
                    assert r.read() == b'ok'
                break
            except OSError:
                if proc.poll() is not None:
                    raise RuntimeError(proc.communicate())
                time.sleep(.1)
        else:
            raise AssertionError('HTTP server failed to become ready')
        for path, marker in [
            ('/', b'Identity Lab'), ('/?code=example&state=test', b'Identity Lab'),
            ('/style.css', b':root'), ('/app.js', b'PKCE'),
            ('/vendor/keycloak.js', b'TestOnly')]:
            with get(path) as r:
                assert r.status == 200 and marker in r.read(), path
                assert r.headers['Cache-Control'] == 'no-store'
                assert r.headers['X-Content-Type-Options'] == 'nosniff'
        for path in ['/missing','/package.json','/node_modules/keycloak-js/lib/keycloak.js']:
            try:
                get(path)
                raise AssertionError('Expected 404')
            except urllib.error.HTTPError as e:
                assert e.code == 404
        with urllib.request.urlopen(urllib.request.Request(base+'/', method='HEAD'), timeout=3) as r:
            assert r.status == 200 and r.read() == b''
        print('PASS: local Node HTTP routes, callback route, security headers and static-file allowlist')
    finally:
        proc.terminate()
        proc.wait(timeout=5)

print('ALL OFFLINE CHECKS PASSED. Docker, Keycloak import and live OIDC authentication remain untested.')
