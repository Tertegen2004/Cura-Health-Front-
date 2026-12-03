import { useState, useEffect, useCallback, useRef } from 'react';
import {
  signalRService,
  SignalRConnectionStatus,
  DEFAULT_SIGNALR_HUB_URL,
} from '../services/signalRService';

export interface UseSignalROptions {
  token?: string | null;
  hubUrl?: string;
  autoConnect?: boolean;
  onNotification?: (notification: any) => void;
  onMessage?: (senderId: string, message: string) => void;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  message: string;
  timestamp: string;
  isSelf?: boolean;
}

/**
 * Custom React hook for SignalR Consultation Hub integration
 */
export function useSignalR(options: UseSignalROptions = {}) {
  const {
    token,
    hubUrl = DEFAULT_SIGNALR_HUB_URL,
    autoConnect = true,
    onNotification,
    onMessage,
  } = options;

  const [status, setStatus] = useState<SignalRConnectionStatus>(signalRService.status);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onNotificationRef = useRef(onNotification);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onNotificationRef.current = onNotification;
    onMessageRef.current = onMessage;
  }, [onNotification, onMessage]);

  useEffect(() => {
    if (hubUrl) {
      signalRService.setHubUrl(hubUrl);
    }
  }, [hubUrl]);

  // Subscribe to connection status
  useEffect(() => {
    const unsubStatus = signalRService.onStatusChange((newStatus) => {
      setStatus(newStatus);
    });

    // Subscribe to ReceiveNotification
    const unsubNotif = signalRService.onReceiveNotification((notification) => {
      setNotifications((prev) => [notification, ...prev]);
      if (onNotificationRef.current) {
        onNotificationRef.current(notification);
      }
    });

    // Subscribe to ReceiveMessage
    const unsubMsg = signalRService.onReceiveMessage((senderId, message) => {
      const newMsg: ChatMessage = {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        senderId,
        message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, newMsg]);
      if (onMessageRef.current) {
        onMessageRef.current(senderId, message);
      }
    });

    return () => {
      unsubStatus();
      unsubNotif();
      unsubMsg();
    };
  }, []);

  // Connect when token is provided and autoConnect is true
  useEffect(() => {
    if (autoConnect && token) {
      signalRService
        .startConnection(token)
        .then(() => setError(null))
        .catch((err) => {
          setError(err?.message || 'Failed to connect to SignalR hub');
        });
    }
  }, [token, autoConnect]);

  const connect = useCallback(async (customToken?: string) => {
    const authToken = customToken || token;
    if (!authToken) {
      throw new Error('No authentication token available to start SignalR connection');
    }
    try {
      setError(null);
      await signalRService.startConnection(authToken);
    } catch (err: any) {
      setError(err?.message || 'Failed to connect to SignalR hub');
      throw err;
    }
  }, [token]);

  const disconnect = useCallback(async () => {
    await signalRService.stopConnection();
  }, []);

  const sendMessage = useCallback(async (receiverId: string, message: string) => {
    try {
      await signalRService.sendMessage(receiverId, message);
      // Append locally to chat history
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          senderId: 'Me',
          message,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSelf: true,
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'Failed to send message');
      throw err;
    }
  }, []);

  return {
    status,
    isConnected: status === 'connected',
    messages,
    notifications,
    error,
    connect,
    disconnect,
    sendMessage,
    signalRService,
  };
}
