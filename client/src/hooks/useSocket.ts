// client/src/hooks/useSocket.ts
// Socket.IO connection hook for React

import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { ServerToClientEvents, ClientToServerEvents } from '../types';

type SocketType = Socket<ServerToClientEvents, ClientToServerEvents>;

const SOCKET_URL = 'https://market-masters-backend.onrender.com';

export function useSocket(): SocketType | null {
  const [socket, setSocket] = useState<SocketType | null>(null);

  useEffect(() => {
    const socketInstance = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
    }) as SocketType;

    socketInstance.on('connect', () => {
      console.log('✅ Connected to server:', socketInstance.id);
    });

    socketInstance.on('disconnect', () => {
      console.log('❌ Disconnected from server');
    });

    socketInstance.on('connect_error', (error) => {
      console.error('Connection error:', error);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.close();
    };
  }, []);

  return socket;
}