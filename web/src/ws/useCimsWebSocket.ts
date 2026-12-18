import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isDemoMode } from '../api/client';
import { useAuth } from '../auth/AuthContext';

export function useCimsWebSocket() {
  const queryClient = useQueryClient();
  const { accessToken } = useAuth();

  useEffect(() => {
    if (isDemoMode()) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const tokenParam = accessToken ? `?token=${encodeURIComponent(accessToken)}` : '';
    const wsUrl = `${proto}//${window.location.host}/ws${tokenParam}`;

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let closedByUser = false;

    const connect = () => {
      try {
        socket = new WebSocket(wsUrl);
      } catch {
        return;
      }

      socket.onopen = () => {
        pingTimer = window.setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            socket.send('ping');
          }
        }, 25000);
      };

      socket.onmessage = (event) => {
        if (event.data === 'pong') return;
        try {
          const msg = JSON.parse(event.data) as { type: string };
          switch (msg.type) {
            case 'new_event':
            case 'event_updated':
              void queryClient.invalidateQueries({ queryKey: ['ops', 'events'] });
              void queryClient.invalidateQueries({ queryKey: ['ops', 'stats'] });
              break;
            case 'alert_published':
              void queryClient.invalidateQueries({ queryKey: ['public', 'alerts'] });
              void queryClient.invalidateQueries({ queryKey: ['public', 'city-status'] });
              void queryClient.invalidateQueries({ queryKey: ['public', 'map'] });
              void queryClient.invalidateQueries({ queryKey: ['public', 'health'] });
              break;
            case 'complaint_created':
            case 'complaint_updated':
              void queryClient.invalidateQueries({ queryKey: ['complaints', 'mine'] });
              void queryClient.invalidateQueries({ queryKey: ['ops', 'complaints'] });
              void queryClient.invalidateQueries({ queryKey: ['ops', 'stats'] });
              break;
            case 'camera_updated':
              void queryClient.invalidateQueries({ queryKey: ['ops', 'cameras'] });
              void queryClient.invalidateQueries({ queryKey: ['ops', 'stats'] });
              void queryClient.invalidateQueries({ queryKey: ['public', 'map'] });
              void queryClient.invalidateQueries({ queryKey: ['public', 'city-status'] });
              break;
            case 'settings_updated':
              void queryClient.invalidateQueries({ queryKey: ['ops', 'settings'] });
              break;
            default:
              break;
          }
        } catch {
          // ignore malformed messages
        }
      };

      socket.onclose = () => {
        if (pingTimer) window.clearInterval(pingTimer);
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 4000);
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (socket && socket.readyState <= WebSocket.OPEN) {
        socket.close();
      }
    };
  }, [accessToken, queryClient]);
}
