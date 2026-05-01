const WEATHER_OPTS = ["clear", "rain", "snow", "hot"];
function demandColor(s) { return s > 0.7 ? "#ef4444" : s > 0.45 ? "#f59e0b" : "#22c55e"; }

function engineerFeatures(weather) {
  const now = new Date();
  const h = now.getHours(), day = now.getDay();
  return {
    hour: h, day_of_week: day,
    is_weekend: (day === 0 || day === 6) ? 1 : 0,
    is_rush_hour: ((h >= 7 && h <= 9) || (h >= 17 && h <= 19)) ? 1 : 0,
    weather_factor: { clear: "1.00", rain: "1.30", snow: "1.50", hot: "0.85" }[weather] || "1.00",
    hour_sin: Math.sin(2 * Math.PI * h / 24).toFixed(3),
    hour_cos: Math.cos(2 * Math.PI * h / 24).toFixed(3),
    day_sin: Math.sin(2 * Math.PI * day / 7).toFixed(3),
    day_cos: Math.cos(2 * Math.PI * day / 7).toFixed(3),
    model_version: "v2.4.1",
  };
}

export default function MLPanel({ demand, zones, weather, onWeatherChange }) {
  const features = engineerFeatures(weather);
  const sorted = Object.entries(zones).sort(
    (a, b) => (demand[b[0]]?.demand_score || 0) - (demand[a[0]]?.demand_score || 0)
  );

  return (
    <div className="panel-content">
      <div className="ml-title">Feature Engineering <span className="ml-badge">Live</span></div>
      <div className="feature-table">
        {Object.entries(features).map(([k, v]) => (
          <div key={k} className="feature-row">
            <span className="feat-name">{k.replace(/_/g, " ")}</span>
            <span className="feat-val">{v}</span>
          </div>
        ))}
      </div>

      <div className="subsection-label">Zone Predictions</div>
      <div className="weather-select">
        {WEATHER_OPTS.map((w) => (
          <button
            key={w}
            className={`weather-btn ${weather === w ? "active" : ""}`}
            onClick={() => onWeatherChange(w)}
          >
            {w.charAt(0).toUpperCase() + w.slice(1)}
          </button>
        ))}
      </div>

      <div className="ml-predictions">
        {sorted.map(([key, z]) => {
          const d = demand[key] || { demand_score: 0.4, confidence: 0.82, predicted_rides: 0 };
          const s = d.demand_score;
          return (
            <div key={key} className="predict-zone">
              <div className="predict-header">
                <span className="predict-name">{z.label}</span>
                <span className="predict-rides" style={{ color: demandColor(s) }}>{d.predicted_rides} rides</span>
              </div>
              <div className="predict-bar-row">
                <span className="predict-label">Demand</span>
                <div className="predict-bar-wrap">
                  <div className="predict-bar-fill" style={{ width: `${(s * 100).toFixed(0)}%`, background: demandColor(s) }} />
                </div>
                <span className="predict-score">{s.toFixed(2)}</span>
              </div>
              <div className="predict-bar-row">
                <span className="predict-label">Confidence</span>
                <div className="predict-bar-wrap">
                  <div className="predict-bar-fill" style={{ width: `${((d.confidence || 0.82) * 100).toFixed(0)}%`, background: "#3b82f6" }} />
                </div>
                <span className="predict-score">{((d.confidence || 0.82) * 100).toFixed(0)}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
