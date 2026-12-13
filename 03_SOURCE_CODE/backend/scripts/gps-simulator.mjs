// GPS simulator — stands in for the DRIVER APP (which doesn't exist yet) so the
// Principal's LIVE GPS map shows buses MOVING in real time.
//
// It logs in as the demo principal and POSTs a moving GPS fix for the two
// GPS-enabled demo drivers (d1, d2) to the REAL backend endpoint
// (POST /transport/locations) every SIM_INTERVAL_MS. Each tick nudges each bus a
// small step along a looping path near the school, so the map's markers advance.
//
// This exercises the real pipeline (POST -> driver_locations table -> GET -> map
// poll). It is a DEMO STAND-IN, clearly labelled: once the driver app reports its
// own device GPS, this simulator is unnecessary.
//
// Run: node scripts/gps-simulator.mjs   (from 03_SOURCE_CODE/backend)

const BASE = process.env.API_BASE || 'http://192.168.29.233:3000/api/v1';
const EMAIL = process.env.DEMO_EMAIL || 'principal@demo.edumid';
const PASSWORD = process.env.DEMO_PASSWORD || 'EdumidDemo@123';
const INTERVAL = Number(process.env.SIM_INTERVAL_MS || 5000);

// Each driver gets a start point + a heading; each tick advances ~0.0004 deg
// (~45 m) and loops within a small box so the motion is visible but bounded.
const drivers = [
  { id: 'd1', lat: 28.5355, lng: 77.3910, dLat: 0.0004, dLng: 0.0003, heading: 45 },
  { id: 'd2', lat: 28.5420, lng: 77.3980, dLat: -0.0003, dLng: 0.0004, heading: 120 },
];
const BOUNDS = { minLat: 28.530, maxLat: 28.548, minLng: 77.386, maxLng: 77.402 };

async function login() {
  const r = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!r.ok) throw new Error(`login ${r.status}`);
  const b = await r.json();
  return b.accessToken;
}

function step(d) {
  d.lat += d.dLat;
  d.lng += d.dLng;
  // bounce within the box (reverse direction at an edge) + jitter heading
  if (d.lat < BOUNDS.minLat || d.lat > BOUNDS.maxLat) d.dLat = -d.dLat;
  if (d.lng < BOUNDS.minLng || d.lng > BOUNDS.maxLng) d.dLng = -d.dLng;
  d.heading = (d.heading + (Math.random() * 20 - 10) + 360) % 360;
}

async function report(token, d) {
  const r = await fetch(`${BASE}/transport/locations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      driverId: d.id,
      lat: Number(d.lat.toFixed(5)),
      lng: Number(d.lng.toFixed(5)),
      speed: Number((6 + Math.random() * 5).toFixed(1)),
      heading: Number(d.heading.toFixed(0)),
    }),
  });
  if (!r.ok) console.error(`POST ${d.id} -> ${r.status}`);
  return r.ok;
}

(async () => {
  let token;
  try {
    token = await login();
    console.log(`[gps-sim] logged in as ${EMAIL}`);
  } catch (e) {
    console.error('[gps-sim] login failed:', e.message);
    process.exit(1);
  }

  console.log(`[gps-sim] simulating ${drivers.length} drivers every ${INTERVAL}ms (Ctrl+C to stop)`);
  setInterval(async () => {
    for (const d of drivers) {
      step(d);
      const ok = await report(token, d);
      if (ok) {
        console.log(
          `[gps-sim] ${d.id} -> ${d.lat.toFixed(5)}, ${d.lng.toFixed(5)} hdg ${d.heading.toFixed(0)}`,
        );
      }
    }
  }, INTERVAL);
})();
