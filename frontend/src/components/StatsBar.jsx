export default function StatsBar({ stats }) {
  return (
    <div className="stats-bar">
      <div className="stat-item"><span className="stat-n">{stats.total_trips}</span><span className="stat-l">Trips</span></div>
      <div className="stat-item"><span className="stat-n">{stats.active_drivers}</span><span className="stat-l">Drivers</span></div>
      <div className="stat-item"><span className="stat-n">${parseFloat(stats.avg_fare || 0).toFixed(0)}</span><span className="stat-l">Avg Fare</span></div>
      <div className="stat-item"><span className="stat-n">{stats.completed}</span><span className="stat-l">Completed</span></div>
    </div>
  );
}
