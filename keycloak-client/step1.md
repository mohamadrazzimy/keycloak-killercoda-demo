## Start the website

Watch the startup progress:

`tail -n 40 /tmp/keycloak-client-setup.log`{{exec}}

Print the public website URL:

`sed 's/PORT/3000/g' /etc/killercoda/host`{{exec}}

Open [Client Website]({{TRAFFIC_HOST1_3000}}) in another browser tab. Copy its **callback URL**.

If the build failed, retry:

`bash /opt/keycloak-client/start.sh`{{exec}}
