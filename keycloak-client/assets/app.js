import Keycloak from '/vendor/keycloak.js';

const $ = id => document.getElementById(id);
const STORAGE = 'identity-lab-config';
const CALLBACK = location.origin + '/';
let adapter = null;
let busy = false;
let refreshTimer = null;

$('origin').value = CALLBACK;
function status(text, kind = '') {
  $('status').textContent = text;
  $('status').className = 'status ' + kind;
}
function message(text, error = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
}
function setBusy(value) {
  busy = value;
  $('connect').disabled = value;
  $('reset').disabled = value;
  $('login').disabled = value || !adapter || !!adapter.authenticated;
  $('logout').disabled = value;
  $('refresh').disabled = value;
}
function readConfig() {
  const u = new URL($('server').value.trim());
  if (u.protocol !== 'https:' || u.username || u.password || u.pathname !== '/' || u.search || u.hash)
    throw new Error('Enter the exact HTTPS root URL of the Keycloak server.');
  const realm = $('realm').value.trim();
  const clientId = $('client').value.trim();
  if (!/^[\w.-]+$/.test(realm) || !/^[\w.-]+$/.test(clientId)) throw new Error('Enter a valid realm and client ID.');
  return { url: u.origin, realm, clientId };
}
function cleanError(error) {
  return error?.message || error?.error_description || error?.error || 'Check the server URL, realm, client registration and browser console.';
}
function clearDashboard() {
  for (const id of ['signed-in', 'role-panel', 'token-panel']) $(id).hidden = true;
  $('signed-out').hidden = false;
  $('claims').textContent = '';
  $('raw').textContent = '';
  $('roles').replaceChildren();
  $('login').disabled = busy || !adapter;
}
function access(id, allowed) {
  const el = $(id);
  el.textContent = allowed ? 'Access granted' : 'Access denied';
  el.classList.toggle('allowed', allowed);
}
function renderDashboard() {
  if (!adapter?.authenticated) return clearDashboard();
  const token = adapter.tokenParsed || {};
  const profile = adapter.idTokenParsed || {};
  const name = profile.name || token.name || token.preferred_username || 'Authenticated user';
  const roles = token.realm_access?.roles || [];
  $('name').textContent = name;
  $('initials').textContent = name.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  $('email').textContent = profile.email || token.email || 'No email claim';
  $('username').textContent = profile.preferred_username || token.preferred_username || '—';
  $('expiry').textContent = token.exp ? new Date(token.exp * 1000).toLocaleString() : '—';
  $('roles').replaceChildren(...roles.map(role => {
    const span = document.createElement('span');
    span.textContent = role;
    return span;
  }));
  access('user-access', roles.includes('demo-user'));
  access('admin-access', roles.includes('demo-admin'));
  $('claims').textContent = JSON.stringify(token, null, 2);
  $('raw').textContent = adapter.token || '';
  $('signed-out').hidden = true;
  for (const id of ['signed-in','role-panel','token-panel']) $(id).hidden = false;
  status('Authenticated', 'good');
}
async function connect(config) {
  if (busy) return;
  setBusy(true);
  clearInterval(refreshTimer);
  adapter = null;
  clearDashboard();
  status('Connecting');
  const discovery = config.url + '/realms/' + encodeURIComponent(config.realm) + '/.well-known/openid-configuration';
  $('discovery').href = discovery;
  $('discovery').hidden = false;
  try {
    sessionStorage.setItem(STORAGE, JSON.stringify(config));
    // Adapter consumes the real OIDC callback and exchanges the code using PKCE.
    const next = new Keycloak(config);
    const authenticated = await next.init({
      pkceMethod: 'S256',
      flow: 'standard',
      responseMode: 'query',
      checkLoginIframe: false,
      redirectUri: CALLBACK
    });
    adapter = next;
    if (authenticated) {
      renderDashboard();
      message('Authenticated with Keycloak. Inspect claims and roles below.');
      refreshTimer = setInterval(async () => {
        if (!adapter?.authenticated || busy) return;
        try { if (await adapter.updateToken(30)) renderDashboard(); }
        catch {
          clearInterval(refreshTimer);
          adapter.clearToken();
          clearDashboard();
          status('Session expired', 'error');
          message('Token refresh failed. Sign in again.', true);
        }
      }, 10000);
    } else {
      // init() without onLoad is not a remote connectivity check. Verify discovery separately.
      let response;
      try {
        response = await fetch(discovery, {cache:'no-store', signal:AbortSignal.timeout(12000)});
      } catch (error) {
        // Some proxies or browser CORS policies prevent reading discovery.
        // Do not claim a verified connection, but permit an explicit login attempt.
        status('Not verified');
        message('Browser could not read OIDC discovery. Open the discovery link to check the server. You may still attempt sign-in if the URL is correct.', true);
        return;
      }
      if (!response.ok) throw new Error('Discovery endpoint returned HTTP ' + response.status);
      const metadata = await response.json();
      if (metadata.issuer !== config.url + '/realms/' + config.realm) throw new Error('Discovery issuer does not match the configured URL.');
      status('Ready to sign in', 'good');
      message('OIDC discovery succeeded. Select Sign in with Keycloak. Client registration is validated during login.');
    }
  } catch(error) {
    adapter = null;
    clearDashboard();
    status('Connection failed', 'error');
    message(cleanError(error), true);
  } finally {
    setBusy(false);
    if (adapter?.authenticated) {
      for (const id of ['server','realm','client','connect','reset']) $(id).disabled = true;
    }
  }
}
$('config').addEventListener('submit', event => {
  event.preventDefault();
  if (adapter?.authenticated) return;
  try { connect(readConfig()); }
  catch (error) { message(cleanError(error), true); }
});
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(CALLBACK); message('Callback URL copied. Register it in the Keycloak server scenario.'); }
  catch { $('origin').select(); message('Select and copy the callback URL manually.'); }
});
$('reset').addEventListener('click', () => {
  if (adapter?.authenticated) return;
  sessionStorage.removeItem(STORAGE);
  location.replace(CALLBACK);
});
$('login').addEventListener('click', async () => {
  if (!adapter || busy) return;
  try { await adapter.login({redirectUri: CALLBACK}); }
  catch (error) { message(cleanError(error), true); }
});
$('logout').addEventListener('click', async () => {
  if (!adapter || busy) return;
  try { await adapter.logout({redirectUri: CALLBACK}); }
  catch (error) { message(cleanError(error), true); }
});
$('refresh').addEventListener('click', async () => {
  if (!adapter?.authenticated || busy) return;
  setBusy(true);
  try { await adapter.updateToken(-1); renderDashboard(); message('Access token refreshed successfully.'); }
  catch(error) { adapter.clearToken(); clearDashboard(); status('Session expired','error'); message(cleanError(error), true); }
  finally { setBusy(false); }
});
try {
  const saved = JSON.parse(sessionStorage.getItem(STORAGE) || 'null');
  if (saved) {
    $('server').value = saved.url;
    $('realm').value = saved.realm;
    $('client').value = saved.clientId;
    connect(readConfig());
  } else if (new URL(location.href).searchParams.has('code')) {
    history.replaceState(null, '', CALLBACK);
    message('The login callback needs the same browser tab that initiated login. Connect and try again.', true);
  }
} catch (error) {
  message(cleanError(error), true);
}
