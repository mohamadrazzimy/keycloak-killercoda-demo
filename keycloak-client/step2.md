## Connect to Keycloak

1. Return to the **Keycloak Server scenario terminal** and run:

    `bash /opt/keycloak-server/register-client.sh`

2. Paste your client website URL when prompted, then press Enter. Copy the Keycloak URL printed on success.
3. Open [Client Website]({{TRAFFIC_HOST1_3000}}).
4. Enter the server's Keycloak URL. Keep Realm **demo**, Client ID **demo-website**.
5. Click **Connect** and then **Sign in with Keycloak**.

The login page is hosted by the Keycloak server, not this client website.
