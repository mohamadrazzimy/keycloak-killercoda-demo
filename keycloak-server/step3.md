## Explore the realm

Open [Admin Console]({{TRAFFIC_HOST1_8080}}/admin/) and choose the **demo** realm.

- Under **Users**, inspect Alice and Bob.
- Under **Realm roles**, inspect `demo-user` and `demo-admin`.
- Under **Clients → demo-website**, inspect the redirect URI, web origins and enabled standard flow.
- Open [OIDC discovery]({{TRAFFIC_HOST1_8080}}/realms/demo/.well-known/openid-configuration) to see authorization, token and JWKS endpoints.

Bob's demo admin role is not a Keycloak administrator role.

Leave this environment active while testing the client website.
