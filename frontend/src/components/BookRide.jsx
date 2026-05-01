import { useState, useEffect } from "react";

export default function BookRide({ zones, demand, trips, onBook, selected }) {
  const [pickup, setPickup] = useState("Times Square, NYC");
  const [dropoff, setDropoff] = useState("Brooklyn Bridge");
  const [zone, setZone] = useState("downtown");

  useEffect(() => { if (selected) setZone(selected); }, [selected]);

  const surge = demand[zone]?.demand_score > 0.7;
  const surgeVal = surge ? (1 + Math.random() * 0.5).toFixed(2) : null;

  return (
    <div className="panel-content">
      <div className="book-form">
        <div>
          <div className="form-label">Pickup</div>
          <input className="form-input" value={pickup} onChange={(e) => setPickup(e.target.value)} />
        </div>
        <div>
          <div className="form-label">Dropoff</div>
          <input className="form-input" value={dropoff} onChange={(e) => setDropoff(e.target.value)} />
        </div>
        <div>
          <div className="form-label">Zone</div>
          <select className="form-input" value={zone} onChange={(e) => setZone(e.target.value)}>
            {Object.entries(zones).map(([k, z]) => (
              <option key={k} value={k}>{z.label}</option>
            ))}
          </select>
        </div>
        {surge && (
          <div className="surge-info">
            Surge pricing active: {surgeVal}x — high demand in this zone
          </div>
        )}
        <button className="book-btn" onClick={() => onBook(pickup, dropoff, zone)}>
          Request Ride
        </button>
      </div>

      <div className="section-label" style={{ paddingTop: 14 }}>Recent Trips</div>
      <div id="trip-list">
        {trips.slice(0, 8).map((t) => (
          <div key={t.id} className={`trip-card ${t.status === "matched" ? "new" : ""}`}>
            <div className="trip-header">
              <span className="trip-id">{t.id} · {t.driver_name}</span>
              <span className={`trip-status ${t.status === "matched" ? "status-matched" : "status-completed"}`}>
                {t.status}
              </span>
            </div>
            <div className="trip-route">{t.pickup} → {t.dropoff}</div>
            <div className="trip-bottom">
              <span className="trip-fare">${parseFloat(t.fare).toFixed(2)}</span>
              {t.surge > 1 && <span className="surge-tag">{t.surge.toFixed(1)}x surge</span>}
              <span className="trip-eta">{t.eta} min ETA</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
