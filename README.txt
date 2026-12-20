PROJECT MESH 3.0 — WINDOWS + ANDROID PREVIEW
A multi-device connectivity prototype built on the original PROJECT MESH 0.2 project.

WHAT IS NEW IN 3.0
- Multi-device rooms: one room host plus up to seven other devices (8 total).
- Peer-to-peer WebRTC data channels between room members.
- Group text messaging and explicit text sharing.
- Send a selected file to all currently connected room members.
- Public STUN servers are configured to improve direct connections across some networks.
- Cryptographically generated room codes and peer IDs.
- Basic WebSocket message-size and rate limits.
- Responsive web app with an installable PWA manifest and offline-cached interface shell.
- Existing local notes, file transfer, room-code workflow and chat are retained.

IMPORTANT: WHAT THIS DOES NOT YET MEAN
- This is a development preview, not a production-ready service.
- STUN can help peers discover network paths, but it does not relay traffic. Some mobile carriers, routers, corporate networks and strict NATs will block direct connections. Reliable global connectivity needs a properly operated TURN relay service. No TURN server or relay credentials are included.
- The app can be installed on supported Android browsers as a PWA when served over HTTPS. This is not yet a native Android APK. A Windows browser/PWA is supported; a signed Windows installer is not included.
- The signalling server must be reachable by every device. For worldwide use, deploy it to a host with HTTPS/WSS. For LAN testing, use the computer's private IP and configure the firewall; browsers may require HTTPS for WebRTC on non-localhost addresses.
- The room server keeps state in memory. Restarting it clears all rooms. It is a star/mesh of browser peers, not a persistent network overlay.
- Room codes are temporary join secrets, not full user authentication. Anyone who obtains a code can attempt to join until the room fills or ends.
- Data channels use WebRTC's built-in transport encryption, but this prototype does not provide verified user identities, end-to-end identity binding, account security, malware scanning, or a security audit. Only connect with people you trust. Do not transfer sensitive files.
- File transfer is limited to 100 MB per file in this preview. Browser memory and device capability also limit practical transfer size.
- Notes are stored only in the current browser profile and are not synced.
- Accounts, device library, transfer history, cloud sync, team administration, developer SDK/API, premium access controls and payment processing are not implemented. Prices in the interface are illustrative only.

WINDOWS SETUP
1. Install Node.js LTS (https://nodejs.org/).
2. Extract this ZIP to a normal folder, for example Desktop\PROJECT-MESH-3.0.
3. Open Command Prompt in that folder.
4. Run: npm install
5. Run: npm start
6. Open: http://localhost:3000
7. In one browser window select Create connection. On another device/window select Join and enter the six-character code.

ANDROID TESTING
- For a real Android device, deploy this app behind HTTPS and open the HTTPS URL in Chrome.
- Use Chrome's menu > Install app / Add to Home screen when available.
- Signalling must be reachable from both devices. Same Wi-Fi alone does not bypass browser secure-context requirements.

WORLDWIDE DEPLOYMENT CHECKLIST
- Host the Node.js signalling server on a reliable HTTPS platform.
- Configure TURN relay (for example, a properly secured coturn service or managed provider); keep credentials server-side and rotate short-lived credentials.
- Add accounts, authorization, room expiry, abuse controls, observability, privacy policy, security testing and backup strategy.
- Use a trusted adult to review hosting, legal, privacy and payment decisions before any public launch or monetization.

TROUBLESHOOTING
- If npm install fails, confirm Node.js is installed and internet is available, then run npm install again.
- If localhost does not open, confirm npm start is still running and visit http://localhost:3000.
- If a peer stays connecting or shows failed, test on another network and understand that a TURN relay is needed for reliable connectivity.
- If a room disappears after a server restart, that is expected in this in-memory preview.
