// One-off helper to get the STRAVA_REFRESH_TOKEN the hourly sync uses.
// Run it on your own computer, never paste the token into a chat.
//
// 1. Create an API app at https://www.strava.com/settings/api
//    (Authorization Callback Domain: localhost).
// 2. STRAVA_CLIENT_ID=… STRAVA_CLIENT_SECRET=… node scripts/strava-auth.mjs
//    → open the printed link, click Authorize. Your browser lands on a
//      localhost page that won't load; copy its whole address.
// 3. STRAVA_CLIENT_ID=… STRAVA_CLIENT_SECRET=… node scripts/strava-auth.mjs "<that address>"
//    → prints the refresh token to save as a GitHub secret.
const { STRAVA_CLIENT_ID: id, STRAVA_CLIENT_SECRET: secret } = process.env;
if (!id || !secret) {
  console.error('Set STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET first (from https://www.strava.com/settings/api).');
  process.exit(1);
}

const arg = process.argv[2];
if (!arg) {
  const url = new URL('https://www.strava.com/oauth/authorize');
  url.search = new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: 'http://localhost', approval_prompt: 'force', scope: 'read,activity:read' });
  console.log(`Open this link, click Authorize, then run this script again with the address you land on:\n\n${url}\n`);
  process.exit(0);
}

const code = arg.includes('code=') ? new URL(arg).searchParams.get('code') : arg;
const res = await fetch('https://www.strava.com/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ client_id: id, client_secret: secret, code, grant_type: 'authorization_code' }),
});
const json = await res.json();
if (!res.ok) {
  console.error('Strava refused the code:', JSON.stringify(json));
  console.error('Codes work once and expire quickly; run step 2 again for a fresh one.');
  process.exit(1);
}
console.log(`Signed in as ${json.athlete?.firstname ?? 'you'}.\n\nSTRAVA_REFRESH_TOKEN=${json.refresh_token}\n\nSave that value as a repository secret; don't share it.`);
