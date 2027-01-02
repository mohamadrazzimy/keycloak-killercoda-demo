## Register your client website

Launch the separate **02 · Keycloak Client Website** scenario. Copy its HTTPS website URL from the client terminal or the website's callback field.

Run this command here, in the **server** terminal:

`bash /opt/keycloak-server/register-client.sh`{{exec}}

At the prompt, paste the website URL and press Enter. The script enables the public client and configures its exact redirect URI, web origin and post-logout URI. It verifies the saved settings.

Go to the client website and enter the Keycloak URL shown by the script; keep realm `demo` and client ID `demo-website`.

If the client's URL changes, repeat registration. This lab allows one registered website URL at a time.
