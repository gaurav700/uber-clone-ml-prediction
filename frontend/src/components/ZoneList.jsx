function demandColor(s) { return s > 0.7 ? "#ef4444" : s > 0.45 ? "#f59e0b" : "#22c55e"; }
function demandLabel(s) { return s > 0.7 ? "High" : s > 0.45 ? "Med" : "Low"; }
function demandClass(s) { return s > 0.7 ? "demand-high" : s > 0.45 ? "demand-med" : "demand-low"; }

export default function ZoneList({ zones, demand, selected, onSelect }) {
  const sorted = Object.entries(zones).sort(
    (a, b) => (demand[b[0]]?.demand_score || 0) - (demand[a[0]]?.demand_score || 0)
  );

  return (
    <div className="zone-list">
      {sorted.map(([key, z]) => {
        const s = demand[key]?.demand_score || 0.4;
        return (
          <div
            key={key}
            className={`zone-item ${selected === key ? "active" : ""}`}
            onClick={() => onSelect(key)}
          >
            <div className="zone-header">
              <span className="zone-name">{z.label}</span>
              <span className={`demand-badge ${demandClass(s)}`}>{demandLabel(s)}</span>
            </div>
            <div className="demand-bar-wrap">
              <div
                className="demand-bar"
                style={{ width: `${(s * 100).toFixed(1)}%`, background: demandColor(s) }}
              />
            </div>
            <div className="zone-footer">
              <span>Score: {s.toFixed(3)}</span>
              <span>{demand[key]?.predicted_rides ?? "—"} predicted</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
