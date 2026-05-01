const http = require("http");
const { WebSocketServer } = require("ws");
const { execSync } = require("child_process");
const path = require("path");

// ─── In-memory state ──────────────────────────────────────────────────────────
const drivers = new Map();
const trips = [];
const demand = {};
let tripCounter = 1000;

// ─── Zone geo centers (lat/lng) ───────────────────────────────────────────────
const ZONES = {
  downtown:   { lat: 40.7128, lng: -74.0060, label: "Downtown Manhattan" },
  airport:    { lat: 40.6413, lng: -73.7781, label: "JFK Airport" },
  suburbs:    { lat: 40.7580, lng: -73.8855, label: "Queens Suburbs" },
  mall:       { lat: 40.7282, lng: -74.0776, label: "Jersey City Mall" },
  stadium:    { lat: 40.8296, lng: -73.9262, label: "Yankee Stadium" },
  hospital:   { lat: 40.7627, lng: -73.9545, label: "Mt. Sinai Hospital" },
  university: { lat: 40.7295, lng: -73.9965, label: "NYU Campus" },
};

const NAMES = ["Alex","Jordan","Sam","Taylor","Morgan","Casey","Riley","Drew","Blake","Avery"];
const CARS  = ["Toyota Camry","Honda Accord","Tesla Model 3","Ford Fusion","Chevy Malibu","Hyundai Sonata"];

// ─── ML: run Python predictor ─────────────────────────────────────────────────
function runMLPrediction(weather = "clear") {
  try {
    const script = `
import sys, json, math, random
sys.path.insert(0, '${path.join(__dirname, "ml")}')
from demand_model import RideDemandPredictor
p = RideDemandPredictor()
result = p.predict_all_zones(weather="${weather}")
print(json.dumps(result))
`;
    const out = execSync(`python3 -c "${script.replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`, { timeout: 5000 });
    return JSON.parse(out.toString());
  } catch (e) {
    // Fallback: simple heuristic if Python fails
    const result = {};
    for (const zone of Object.keys(ZONES)) {
      const hour = new Date().getHours();
      const isRush = (hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19);
      result[zone] = {
        demand_score: Math.random() * 0.5 + (isRush ? 0.4 : 0.1),
        confidence: 0.8 + Math.random() * 0.15,
        predicted_rides: Math.floor(Math.random() * 30 + 5),
      };
    }
    return result;
  }
}

// ─── Seed drivers ─────────────────────────────────────────────────────────────
function seedDrivers(count = 12) {
  const zoneKeys = Object.keys(ZONES);
  for (let i = 0; i < count; i++) {
    const zone = zoneKeys[i % zoneKeys.length];
    const base = ZONES[zone];
    const id = `D${1000 + i}`;
    drivers.set(id, {
      id,
      name: NAMES[i % NAMES.length],
      car: CARS[i % CARS.length],
      rating: +(4.2 + Math.random() * 0.8).toFixed(1),
      status: Math.random() > 0.3 ? "available" : "busy",
      lat: base.lat + (Math.random() - 0.5) * 0.05,
      lng: base.lng + (Math.random() - 0.5) * 0.05,
      zone,
      trips_completed: Math.floor(Math.random() * 500),
    });
  }
}

// ─── Simulate live movement ───────────────────────────────────────────────────
function simulateDriverMovement() {
  for (const [, d] of drivers) {
    if (d.status === "available") {
      d.lat += (Math.random() - 0.5) * 0.002;
      d.lng += (Math.random() - 0.5) * 0.002;
    }
  }
}

// ─── WebSocket broadcast ──────────────────────────────────────────────────────
function broadcast(wss, type, data) {
  const msg = JSON.stringify({ type, data, ts: Date.now() });
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(msg);
  }
}

// ─── REST: simple router ──────────────────────────────────────────────────────
function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
}

function json(res, data, code = 200) {
  cors(res);
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try { resolve(JSON.parse(body)); } catch { resolve({}); }
    });
  });
}

// ─── Main ─────────────────────────────────────────────────────────────────────
seedDrivers();

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") { cors(res); res.writeHead(204); res.end(); return; }

  const url = req.url.split("?")[0];

  if (url === "/api/demand" && req.method === "GET") {
    return json(res, { zones: ZONES, demand });
  }

  if (url === "/api/drivers" && req.method === "GET") {
    return json(res, { drivers: [...drivers.values()] });
  }

  if (url === "/api/trips" && req.method === "GET") {
    return json(res, { trips: trips.slice(-50) });
  }

  if (url === "/api/book" && req.method === "POST") {
    const body = await parseBody(req);
    const available = [...drivers.values()].filter((d) => d.status === "available");
    if (!available.length) return json(res, { error: "No drivers available" }, 503);

    const driver = available[Math.floor(Math.random() * available.length)];
    driver.status = "busy";

    const trip = {
      id: `T${++tripCounter}`,
      driver_id: driver.id,
      driver_name: driver.name,
      driver_car: driver.car,
      driver_rating: driver.rating,
      pickup: body.pickup || "Current Location",
      dropoff: body.dropoff || "Destination",
      fare: +(5 + Math.random() * 25).toFixed(2),
      eta: Math.floor(Math.random() * 8 + 2),
      status: "matched",
      surge: demand[body.zone]?.demand_score > 0.7 ? +(1 + Math.random() * 0.5).toFixed(2) : 1.0,
      zone: body.zone || "downtown",
      created_at: new Date().toISOString(),
    };
    trips.push(trip);

    // Auto-complete after delay
    setTimeout(() => {
      trip.status = "completed";
      driver.status = "available";
      driver.trips_completed++;
    }, 15000);

    return json(res, { trip });
  }

  if (url === "/api/stats" && req.method === "GET") {
    const total = trips.length;
    const completed = trips.filter((t) => t.status === "completed").length;
    const active = [...drivers.values()].filter((d) => d.status === "busy").length;
    const avgFare = total
      ? (trips.reduce((s, t) => s + t.fare, 0) / total).toFixed(2)
      : "0.00";
    return json(res, { total_trips: total, completed, active_drivers: active, avg_fare: avgFare });
  }

  cors(res); res.writeHead(404); res.end("Not found");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  console.log("WS client connected");
  // Send initial state
  ws.send(JSON.stringify({ type: "init", data: { drivers: [...drivers.values()], demand, zones: ZONES } }));

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw);
      if (msg.type === "request_demand") {
        const pred = runMLPrediction(msg.weather || "clear");
        Object.assign(demand, pred);
        broadcast(wss, "demand_update", { demand, zones: ZONES });
      }
    } catch {}
  });
});

// ─── Real-time update loop ────────────────────────────────────────────────────
let tick = 0;
setInterval(() => {
  tick++;
  simulateDriverMovement();
  broadcast(wss, "drivers_update", { drivers: [...drivers.values()] });

  // Run ML prediction every 10 ticks (10s)
  if (tick % 10 === 0) {
    const weather = ["clear","rain","clear","clear","hot"][Math.floor(Math.random()*5)];
    const pred = runMLPrediction(weather);
    Object.assign(demand, pred);
    broadcast(wss, "demand_update", { demand, zones: ZONES, weather });
    
    // Simulate a random trip event
    if (Math.random() > 0.6) {
      const zoneKeys = Object.keys(ZONES);
      const zone = zoneKeys[Math.floor(Math.random() * zoneKeys.length)];
      broadcast(wss, "trip_event", {
        zone,
        type: Math.random() > 0.5 ? "new_request" : "completed",
        demand_score: pred[zone]?.demand_score,
      });
    }
  }
}, 1000);

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`🚗 Uber Clone backend running on http://localhost:${PORT}`));
