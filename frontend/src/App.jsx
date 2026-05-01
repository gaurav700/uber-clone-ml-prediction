import { useState, useEffect, useRef, useCallback } from "react";
import useWebSocket from "./hooks/useWebSocket";
import MapCanvas from "./components/MapCanvas";
import ZoneList from "./components/ZoneList";
import BookRide from "./components/BookRide";
import MLPanel from "./components/MLPanel";
import StreamPanel from "./components/StreamPanel";
import StatsBar from "./components/StatsBar";
import "./App.css";

const API = "http://localhost:3001/api";
const WS_URL = "ws://localhost:3001";

export default function App() {
  const [demand, setDemand] = useState({});
  const [drivers, setDrivers] = useState([]);
  const [trips, setTrips] = useState([]);
  const [stats, setStats] = useState({ total_trips: 0, completed: 0, active_drivers: 0, avg_fare: "0.00" });
  const [zones, setZones] = useState({});
  const [mapMode, setMapMode] = useState("both");
  const [weather, setWeather] = useState("clear");
  const [activeTab, setActiveTab] = useState("book");
  const [streamLog, setStreamLog] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const wsRef = useRef(null);

  const addStream = useCallback((msg, type = "event") => {
    setStreamLog((prev) => [{ msg, type, ts: new Date().toLocaleTimeString() }, ...prev].slice(0, 50));
  }, []);

  // WebSocket connection
  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => addStream("[WS] Connected to real-time server", "event");

    ws.onmessage = (e) => {
      const { type, data } = JSON.parse(e.data);
      if (type === "init") {
        setDrivers(data.drivers || []);
        setZones(data.zones || {});
        setDemand(data.demand || {});
      } else if (type === "drivers_update") {
        setDrivers(data.drivers || []);
      } else if (type === "demand_update") {
        setDemand(data.demand || {});
        setZones(data.zones || {});
        addStream(`[ML] Demand updated · weather:${data.weather || "clear"}`, "demand");
      } else if (type === "trip_event") {
        addStream(`[STREAM] ${data.type} zone=${data.zone} demand=${(data.demand_score || 0).toFixed(3)}`, "trip");
      }
    };

    ws.onclose = () => addStream("[WS] Connection closed", "event");

    return () => ws.close();
  }, [addStream]);

  // Request ML predictions on weather change
  useEffect(() => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: "request_demand", weather }));
      addStream(`[ML] Re-running pipeline with weather: ${weather}`, "demand");
    }
  }, [weather, addStream]);

  // Poll REST stats
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch(`${API}/stats`);
        const data = await res.json();
        setStats(data);
      } catch {}
    };
    fetchStats();
    const id = setInterval(fetchStats, 5000);
    return () => clearInterval(id);
  }, []);

  const bookRide = async (pickup, dropoff, zone) => {
    try {
      const res = await fetch(`${API}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickup, dropoff, zone }),
      });
      const data = await res.json();
      if (data.trip) {
        setTrips((prev) => [data.trip, ...prev].slice(0, 20));
        addStream(`[TRIP] ${data.trip.id} matched → ${data.trip.driver_name} · $${data.trip.fare}`, "trip");
      }
    } catch (e) {
      addStream("[ERR] Booking failed - is the server running?", "event");
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          <div className="logo-icon">U</div>
          RideML Dashboard
          <span className="logo-sub">NYC · ML-Enhanced Dispatch</span>
        </div>
        <StatsBar stats={stats} />
        <div className="ws-indicator">
          <span className="ws-dot" />
          Live · WebSocket
        </div>
      </header>

      <aside className="sidebar">
        <div className="section-label">Demand Zones</div>
        <ZoneList
          zones={zones}
          demand={demand}
          selected={selectedZone}
          onSelect={setSelectedZone}
        />
      </aside>

      <main className="map-area">
        <MapCanvas
          zones={zones}
          demand={demand}
          drivers={drivers}
          mode={mapMode}
        />
        <div className="map-controls">
          {["heatmap", "drivers", "both"].map((m) => (
            <button
              key={m}
              className={`map-btn ${mapMode === m ? "active" : ""}`}
              onClick={() => setMapMode(m)}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </main>

      <aside className="right-panel">
        <div className="panel-tabs">
          {["book", "ml", "stream"].map((t) => (
            <div
              key={t}
              className={`tab ${activeTab === t ? "active" : ""}`}
              onClick={() => setActiveTab(t)}
            >
              {t === "book" ? "Book Ride" : t === "ml" ? "ML Model" : "Stream"}
            </div>
          ))}
        </div>

        {activeTab === "book" && (
          <BookRide
            zones={zones}
            demand={demand}
            trips={trips}
            onBook={bookRide}
            selected={selectedZone}
          />
        )}
        {activeTab === "ml" && (
          <MLPanel demand={demand} zones={zones} weather={weather} onWeatherChange={setWeather} />
        )}
        {activeTab === "stream" && <StreamPanel log={streamLog} />}
      </aside>
    </div>
  );
}
