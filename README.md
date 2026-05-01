# Uber Clone — ML-Enhanced Ride Demand Prediction

A full-stack ride-hailing simulation with a real-time ML demand prediction pipeline.

## Architecture

```
uber-clone/
├── ml/
│   └── demand_model.py        # Python ML pipeline (feature engineering + TensorFlow-ready)
├── backend/
│   └── server.js              # Node.js REST API + WebSocket server
└── frontend/
    └── src/
        ├── App.jsx             # Main React app
        ├── components/
        │   ├── MapCanvas.jsx   # Canvas-based live driver/heatmap map
        │   ├── ZoneList.jsx    # Demand zone sidebar
        │   ├── BookRide.jsx    # Trip booking panel
        │   ├── MLPanel.jsx     # ML features + predictions panel
        │   └── StreamPanel.jsx # WebSocket stream log
        └── App.css
```

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18 + Vite |
| Backend | Node.js (no framework) + ws |
| ML Pipeline | Python · scikit-learn-compatible · TensorFlow-ready |
| Real-time | WebSockets (ws library) |
| Map | HTML5 Canvas (no external map lib needed) |

## Quick Start

### 1. Backend

```bash
cd backend
npm install
node server.js
# Runs on http://localhost:3001
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

### 3. ML Pipeline (standalone test)

```bash
python3 ml/demand_model.py
```

## ML Pipeline Details

### Feature Engineering (`demand_model.py`)

The pipeline transforms raw ride events into model-ready features:

- **Temporal features**: hour, day-of-week, sin/cos cyclical encoding
- **Context features**: weather factor, event multiplier, zone base demand
- **Derived features**: is_rush_hour, is_weekend flags

### Prediction Model

Simulates a TensorFlow dense neural network with:
- Input layer: 11 features
- Hidden layers: 64 → 32 → 16 neurons (ReLU activations)
- Output: demand score [0, 1] + confidence interval

In production, replace `runMLPrediction()` in `server.js` with a real TensorFlow.js or Python gRPC call.

### Real-Time Data Streaming

WebSocket events pushed every second:
- `drivers_update` — GPS positions of all 12 drivers
- `demand_update` — ML predictions for all 7 zones (every 10s)
- `trip_event` — new requests, completions, cancellations

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/demand | Zone demand + ML scores |
| GET | /api/drivers | All driver positions & status |
| GET | /api/trips | Last 50 trips |
| POST | /api/book | Book a new ride |
| GET | /api/stats | Aggregate stats |

## WebSocket Messages

```json
// Server → Client
{ "type": "demand_update", "data": { "demand": {...}, "weather": "rain" } }
{ "type": "drivers_update", "data": { "drivers": [...] } }
{ "type": "trip_event", "data": { "zone": "downtown", "type": "new_request" } }

// Client → Server
{ "type": "request_demand", "weather": "rain" }
```

## Extending with Real TensorFlow

```python
# In ml/demand_model.py, replace predict() with:
import tensorflow as tf
model = tf.keras.models.load_model('models/demand_v2.h5')

def predict(self, timestamp, zone, weather="clear"):
    features = self.engineer_features(timestamp, zone, weather)
    feature_vector = np.array([[v for v in features.values()]])
    score = model.predict(feature_vector)[0][0]
    return { "zone": zone, "demand_score": float(score) }
```

## Training Data Format

```json
{
  "timestamp": "2026-05-01T17:30:00",
  "zone": "downtown",
  "actual_rides": 42,
  "weather": "rain",
  "has_event": false,
  "surge_multiplier": 1.8
}
```
