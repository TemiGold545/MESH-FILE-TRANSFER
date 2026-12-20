PROJECT MESH 4.0 — TURN-READY PREVIEW

WHAT CHANGED
- Adds GET /healthz for deployment health checks.
- Adds GET /api/ice-config to provide WebRTC ICE server configuration.
- Supports TURN REST API credentials generated server-side using a shared secret (HMAC-SHA1 username/credential format used by coturn-compatible TURN services).
- Browser requests ICE configuration without caching it.
- Existing STUN fallback remains active when TURN is not configured.
- The TURN shared secret is never placed in public JavaScript.

IMPORTANT: TURN PROVIDER REQUIREMENT
Choose an external TURN provider that explicitly supports coturn-compatible TURN REST API / shared-secret authentication. A provider that only gives a permanent static username/password will need a different integration. Do not paste credentials into public source files or commit them to GitHub.

LOCAL TEST
1. Install Node.js LTS.
2. Run npm install.
3. Run npm start.
4. Open http://localhost:3000.
5. Check http://localhost:3000/healthz.
6. Check http://localhost:3000/api/ice-config (without TURN settings it should show STUN servers and turnConfigured:false).

TURN ENVIRONMENT VARIABLES
Set these on the server only:
- TURN_URLS: comma-separated TURN URLs, e.g. turn:turn.example.net:3478,turns:turn.example.net:5349
- TURN_SHARED_SECRET: provider's REST/shared secret (keep private)
- TURN_TTL_SECONDS: optional credential lifetime, default 3600; allowed range 300–86400

The TURN provider must use the same shared-secret REST credential method. The server creates a time-limited username and HMAC-SHA1 credential. Check the provider's required URL syntax, ports, TLS support, and credential format before deployment.

RENDER DEPLOYMENT
1. Create a NEW GitHub repository for this 4.0 preview. Do not overwrite the working 3.0 repository yet.
2. Upload the contents of this folder to the repository root (package.json, package-lock.json if generated, server.js, public/).
3. In Render choose New > Web Service and connect the new repository.
4. Runtime: Node. Build command: npm install. Start command: npm start.
5. Set Health Check Path to /healthz.
6. Add TURN_URLS, TURN_SHARED_SECRET and optionally TURN_TTL_SECONDS in Render Environment. Never add TURN_SHARED_SECRET to GitHub.
7. Deploy and inspect logs.
8. Visit the Render URL and /healthz. Test Android and Windows from different networks.

RENDER NOTES
- The server listens on process.env.PORT and 0.0.0.0.
- Render supports WebSockets for web services.
- A free service may spin down after inactivity; first request/connection may take time.
- Render hosts the app/signalling server; TURN traffic is carried by the external TURN provider, not through the Render app.

TEST PLAN
- Confirm /healthz returns {"ok":true}.
- Confirm /api/ice-config returns turnConfigured:true after valid TURN settings are added. Do not share its response publicly because it contains temporary TURN credentials.
- Test two devices on separate networks (for example, Windows on Wi-Fi and Android on mobile data).
- Verify chat and a small file transfer.
- If connection fails, inspect browser console and provider TURN usage/logs. TURN credentials and provider quota must be valid.

SECURITY AND SCOPE
This is a development preview, not a production security review. Room codes are temporary join secrets; there are no user accounts or persistent history. TURN credentials are short-lived but the public endpoint is not tied to authenticated user accounts yet. Add account authentication, stricter abuse controls, monitoring, privacy policy, and a security review before opening it to public users. Avoid confidential files during testing.
