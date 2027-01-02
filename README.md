# Keycloak + Killercoda: two-scenario demo

Run an identity provider in one Killercoda session and a real browser-based OIDC client in a second independent session. No local Docker or Node installation is required for learners.

```mermaid
flowchart LR
    B[Browser]
    subgraph S1[01 · Keycloak Server]
        K[Keycloak :8080]
    end
    subgraph S2[02 · Client Website]
        W[Node static web server :3000]
    end
    B <-->|HTTPS · login and token exchange| K
    B <-->|HTTPS · website| W
```

The browser redirects to Keycloak and exchanges an authorization code for tokens using PKCE. The web server only serves the client application's files; the two machines do not need a private shared network.

## 1. Upload this repository to GitHub

1. Extract the ZIP. Open the extracted `keycloak-killercoda-demo` folder.
2. On [GitHub](https://github.com/new), create a repository named **keycloak-killercoda-demo**. A public repository is fine: it contains only lab credentials, no production secrets.
3. Open the new repository, choose **uploading an existing file** (or **Add file → Upload files**) and drag the **contents of the extracted folder**, preserving its subfolders. Do not upload the ZIP itself or nest the whole project under another folder.
4. Commit the files on the `main` branch. Verify that `README.md`, `keycloak-server/` and `keycloak-client/` are at the repository root.

Alternatively, from inside the extracted folder:

```bash
git init -b main
git add .
git commit -m "Add Keycloak server and OIDC client scenarios"
git remote add origin https://github.com/YOUR_USERNAME/keycloak-killercoda-demo.git
git push -u origin main
```

Replace `YOUR_USERNAME`. If GitHub already has commits, use a clone and copy these files into it rather than overwriting remote history.

## 2. Publish on Killercoda

1. Sign into [Killercoda](https://killercoda.com/) and navigate to your Creator profile.
2. Under **Creator Repository**, add `YOUR_USERNAME/keycloak-killercoda-demo` and branch `main`.
3. Copy the Killercoda deploy key into GitHub **Settings → Deploy keys → Add deploy key** (read-only is sufficient).
4. Copy the Killercoda payload URL and secret into GitHub **Settings → Webhooks → Add webhook**; choose content type `application/json` and the push event.
5. Check **Creator Scenarios**. The two scenarios should be detected from their root folders. Follow Killercoda's [creator setup](https://killercoda.com/creators/get-started) if its interface changes.
6. Open the **01 · Keycloak Identity Provider** scenario and **02 · Keycloak Client Website** scenario in separate browser tabs. Keep both running during the lab. Check that your Killercoda account allows two simultaneous active sessions. If not, use two authorized accounts or an appropriate plan.

No `structure.json` is necessary for these two independent scenario directories.

## 3. Start and connect the scenarios

### A. Keycloak server tab

The intro background script starts Keycloak automatically. Select Start scenario to view the walkthrough. In its terminal, run:

```bash
bash /opt/keycloak-server/info.sh
```

Wait for the server URL and the generated admin password. Save the **Keycloak URL** (not the admin URL). The realm is `demo`.

If first startup is still running:

```bash
tail -n 50 /tmp/keycloak-server-setup.log
```

### B. Client website tab

Its background script builds and starts the website. In its terminal, run:

```bash
sed 's/PORT/3000/g' /etc/killercoda/host
```

Copy that **website URL**. You can also open the website using the clickable link in the scenario. Copy the callback URL shown on its page.

If the site isn't ready:

```bash
tail -n 50 /tmp/keycloak-client-setup.log
```

### C. Register the website on Keycloak

Return to the **server scenario terminal**:

```bash
bash /opt/keycloak-server/register-client.sh
```

Paste the client site's HTTPS root URL at the prompt and press Enter. The script enables client `demo-website`, registers exactly one allowed redirect URI, CORS origin and logout URI, enforces PKCE S256, and verifies the saved settings.

It replaces any previously registered site URL. If you restart the client scenario and receive a new URL, repeat this step.

**Manual alternative:** In Keycloak Admin Console, select realm `demo` → Clients → `demo-website`. Enable it, set **Valid redirect URIs** to the website URL ending in `/`, **Valid post logout redirect URIs** to that exact same URL, and **Web origins** to the website origin without a trailing slash. Keep client authentication off, Standard flow on, implicit/direct grants off, and PKCE S256 selected. Save.

### D. Sign in

In the website, paste the Keycloak URL into **Keycloak server URL**. Leave Realm = `demo` and Client ID = `demo-website`. Select **Connect**, then **Sign in with Keycloak**.

| Account | Password | Realm roles |
| --- | --- | --- |
| alice | `DemoUser123!` | demo-user |
| bob | `DemoAdmin123!` | demo-user, demo-admin |

The actual Keycloak admin console account is separate: username `admin`, password generated per server session. Retrieve it with `bash /opt/keycloak-server/info.sh`. Bob is not a Keycloak administrator.

### E. Test the result

- Alice: user dashboard granted, admin dashboard denied.
- Bob: both dashboard cards granted.
- Inspect access-token claims such as issuer (`iss`), client (`azp`), expiry (`exp`), username, and `realm_access.roles`.
- Refresh the token manually, or wait for automatic refresh. Access tokens last 120 seconds.
- Sign out using the website, sign in again as the other lab user, and compare permissions.
- To demonstrate the Keycloak SSO session, reload the website and click Sign in again before signing out. Keycloak may reuse the existing login session without asking for credentials. The app deliberately disables iframe-based session checks for cross-site browser compatibility.

The browser does not store access/refresh tokens persistently. It retains only the connection settings in sessionStorage across the OAuth redirect (the adapter independently manages protocol callback state). The displayed UI roles are educational visibility checks, not server-side access control; a real API must validate access tokens independently and authorize requests server-side.

## 4. Troubleshooting

| Symptom | What to check |
| --- | --- |
| Site is not responding | Wait for the image pull/build; inspect startup log and use the clickable scenario link. |
| Keycloak is not ready | `docker logs --tail 100 keycloak-demo` on the server; retry with `bash /opt/keycloak-server/start.sh`. |
| Client build failed | `bash /opt/keycloak-client/start.sh` on the client; check Docker pulls and npm connectivity. |
| Invalid redirect URI | Register the exact current website root URL with a final slash. Do not add wildcard URLs. |
| Client not found or disabled | Ensure realm `demo` and client `demo-website`; run the registration script. |
| CORS or token exchange failed | Check exact web origin, the configured Keycloak URL (without `/admin/` or `/realms/demo`), and HTTPS browser console errors. |
| Issuer mismatch or mixed content | Use the public port proxy URL, not localhost. Verify the discovery document issuer and that the proxy supplies expected forwarded headers. |
| Login no longer works | Check that both sessions are still active. When one is recreated, copy its new URL and reconfigure. |
| Can only open one scenario | Confirm simultaneous session entitlement/limits with Killercoda. Individual scenario lifetime limits also apply. |
| Logout or callback fails | Use the exact registered root URI, keep the same website tab through login, and retry after re-registering. |

Useful commands:

```bash
# SERVER scenario
docker ps
docker logs --tail 100 keycloak-demo
bash /opt/keycloak-server/info.sh

# CLIENT scenario
docker ps
docker logs --tail 100 keycloak-demo-website
curl -fsS http://127.0.0.1:3000/health
```

To discard a broken lab, end/restart the corresponding Killercoda session. Restarting the Keycloak scenario loses its temporary database and generates a new admin password.

## 5. Repository layout

- `keycloak-server/index.json` — scenario metadata and asset mapping
- `keycloak-server/assets/` — pinned Keycloak image startup, realm import, URL reporting, exact client registration
- `keycloak-client/index.json` — scenario metadata and asset mapping
- `keycloak-client/assets/` — Dockerfile, Node static server, browser UI and adapter integration
- `tests/validate.py` — offline integrity, shell/JavaScript syntax and static web server smoke tests

Technology: Keycloak 26.8.4, keycloak-js 26.2.5, Node 22 Alpine, Keycloak built-in development database. Server scenario uses 4 GB RAM and client uses 2 GB RAM. Both use Docker on Killercoda Ubuntu.

## 6. Security and testing

Only use disposable demonstration credentials and data. Killercoda proxy URLs are public; the Keycloak server uses development mode, without production hardening or persistent storage. Random admin credentials are printed only by the server terminal information command. Do not deploy this repository as a production IAM system.

Run the offline checks from the repository root:

```bash
python3 tests/validate.py
```

Requires Python 3, Bash and Node.js. The tests do not require Docker or Internet access. They cannot prove cross-session login, realm import or Killercoda's proxy behavior. Verify the live flow in §3 after publishing. Real Docker image builds, Keycloak startup, and end-to-end browser authentication require a networked Docker-capable environment. The original package was not tested in a live Killercoda session.

## References

- [Killercoda creator docs](https://killercoda.com/creators)
- [Create a Killercoda scenario](https://killercoda.com/creators/get-started)
- [Keycloak Docker guide](https://www.keycloak.org/getting-started/getting-started-docker)
- [Keycloak hostname configuration](https://www.keycloak.org/server/hostname)
- [Keycloak JavaScript adapter](https://www.keycloak.org/securing-apps/javascript-adapter)
- [Keycloak Admin CLI](https://www.keycloak.org/docs/latest/server_admin/)
