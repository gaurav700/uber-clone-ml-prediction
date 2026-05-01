export function StreamPanel({ log }) {
  return (
    <div className="panel-content">
      <div className="stream-header">WebSocket Data Stream</div>
      <div className="stream-log">
        {log.map((e, i) => (
          <div key={i} className={`stream-item ${e.type}`}>
            <span className="stream-ts">{e.ts}</span> {e.msg}
          </div>
        ))}
      </div>
    </div>
  );
}

export default StreamPanel;
