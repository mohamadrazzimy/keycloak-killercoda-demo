## Try authentication and roles

First sign in as the demo user:

- Username: `alice`
- Password: `DemoUser123!`

Verify the user dashboard is granted and the admin dashboard is denied. Inspect the access token claims. Refresh the token.

Sign out, then sign in as:

- Username: `bob`
- Password: `DemoAdmin123!`

Both dashboards should be granted. Compare the realm roles in the access token.

Reload the website and sign in again without signing out first to observe how Keycloak can reuse the identity provider session.

The role cards demonstrate browser-side display logic. They are not a protected API.
