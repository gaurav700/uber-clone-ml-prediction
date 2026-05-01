import { useCallback, useEffect, useRef } from "react";

export default function useWebSocket(url, onMessage) {
  const wsRef = useRef(null);

  const send = useCallback((data) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  useEffect(() => {
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      try {
        onMessage(JSON.parse(e.data));
      } catch {}
    };

    return () => ws.close();
  }, [url]);

  return { send };
}