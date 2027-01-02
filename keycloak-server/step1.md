## Start the identity provider

Check startup progress:

`tail -n 40 /tmp/keycloak-server-setup.log`{{exec}}

When ready, print your public Keycloak server URL and the generated master admin password:

`bash /opt/keycloak-server/info.sh`{{exec}}

Copy the **Keycloak URL**, not the admin console URL. Open [Keycloak Admin Console]({{TRAFFIC_HOST1_8080}}/admin/) in a new tab and sign in with the printed credentials.

If automatic setup failed, retry:

`bash /opt/keycloak-server/start.sh`{{exec}}
