// client/src/components/ConnectionIndicator.tsx

import { useState, useEffect } from 'react';
import { Socket } from 'socket.io-client';

interface ConnectionIndicatorProps {
  socket: Socket | null;
}

export default function ConnectionIndicator({ socket }: ConnectionIndicatorProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [ping, setPing] = useState(0);

  useEffect(() => {
    if (!socket) return;

    // Track connection state
    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    setIsConnected(socket.connected);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    // Measure ping every 10 seconds
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        const start = Date.now();
        socket.emit('ping', () => {
          const latency = Date.now() - start;
          setPing(latency);
        });
      }
    }, 10000);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      clearInterval(pingInterval);
    };
  }, [socket]);

  if (!socket) {
    return (
      <div className="flex items-center gap-1.5 text-xs">
        <div className="w-2 h-2 rounded-full bg-gray-500"></div>
        <span className="text-white/50">No connection</span>
      </div>
    );
  }

  const getStatus = () => {
    if (!isConnected) {
      return {
        color: 'bg-red-500',
        text: 'Disconnected',
        textColor: 'text-red-400',
        pulse: 'animate-pulse',
      };
    }
    if (ping > 2000) {
      return {
        color: 'bg-yellow-500',
        text: `Slow (${Math.round(ping / 1000)}s)`,
        textColor: 'text-yellow-400',
        pulse: '',
      };
    }
    return {
      color: 'bg-green-500',
      text: 'Connected',
      textColor: 'text-green-400',
      pulse: '',
    };
  };

  const status = getStatus();

  return (
    <div className="flex items-center gap-1.5 text-xs" title={`Ping: ${ping}ms`}>
      <div className={`w-2 h-2 rounded-full ${status.color} ${status.pulse}`}></div>
      <span className={status.textColor}>{status.text}</span>
    </div>
  );
}