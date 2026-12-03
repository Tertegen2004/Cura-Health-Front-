import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';

export type SignalRConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export type NotificationCallback = (...args: any[]) => void;
export type MessageCallback = (senderId: string, message: string) => void;
export type StatusChangeCallback = (status: SignalRConnectionStatus) => void;

export const DEFAULT_SIGNALR_HUB_URL = 'https://localhost:7257/consultationHub';

/**
 * Custom SignalR Logger: routes logs gracefully to avoid throwing unhandled
 * console.error exceptions in automated test runners or browser watchers
 * while ASP.NET Core backend is starting or offline.
 */
const customSignalRLogger = {
  log: (logLevel: LogLevel, message: string) => {
    if (logLevel >= LogLevel.Error) {
      console.warn(`[SignalR Hub Connection] ${message}`);
    } else if (logLevel >= LogLevel.Warning) {
      console.warn(`[SignalR Hub Warning] ${message}`);
    } else if (logLevel >= LogLevel.Information) {
      console.info(`[SignalR Hub Info] ${message}`);
    }
  },
};

/**
 * Real-time SignalR Service for ConsultationHub (ASP.NET Core).
 * 
 * Connected directly via @microsoft/signalr HubConnectionBuilder.
 * No mock/simulation logic: relies completely on the backend server
 * to broadcast real-time consultation notifications and messages.
 */
export class SignalRService {
  private hubUrl: string;
  private connection: HubConnection | null = null;
  private currentToken: string | null = null;
  private isConnecting: boolean = false;

  private statusListeners: Set<StatusChangeCallback> = new Set();
  private notificationListeners: Set<NotificationCallback> = new Set();
  private messageListeners: Set<MessageCallback> = new Set();
  private eventListeners: Map<string, Set<(...args: any[]) => void>> = new Map();

  constructor(hubUrl: string = DEFAULT_SIGNALR_HUB_URL) {
    this.hubUrl =
      typeof window !== 'undefined'
        ? localStorage.getItem('signalr_hub_url') ||
          (import.meta as any).env?.VITE_SIGNALR_HUB_URL ||
          hubUrl
        : hubUrl;
  }

  /**
   * Retrieves the raw underlying HubConnection instance
   */
  public get hubConnection(): HubConnection | null {
    return this.connection;
  }

  /**
   * Current connection status
   */
  public get status(): SignalRConnectionStatus {
    if (!this.connection) return 'disconnected';
    switch (this.connection.state) {
      case HubConnectionState.Connected:
        return 'connected';
      case HubConnectionState.Connecting:
        return 'connecting';
      case HubConnectionState.Reconnecting:
        return 'reconnecting';
      case HubConnectionState.Disconnected:
      default:
        return 'disconnected';
    }
  }

  /**
   * Returns true if the hub connection is currently active and connected
   */
  public isConnected(): boolean {
    return this.connection?.state === HubConnectionState.Connected;
  }

  /**
   * Starts real-time SignalR connection with JWT token.
   * Hub URL: https://localhost:7257/consultationHub
   */
  public async startConnection(token: string): Promise<void> {
    if (!token) {
      console.warn('[SignalRService] Token is required to start SignalR connection');
      return;
    }

    this.currentToken = token;

    // If already connected with the same token, reuse
    if (this.connection?.state === HubConnectionState.Connected) {
      console.log('[SignalRService] Already connected to SignalR Hub at:', this.hubUrl);
      this.notifyStatusChange('connected');
      return;
    }

    if (this.isConnecting) {
      console.log('[SignalRService] Connection attempt already in progress...');
      return;
    }

    this.isConnecting = true;
    this.notifyStatusChange('connecting');

    try {
      // Clean up previous connection if exists
      if (this.connection) {
        try {
          await this.connection.stop();
        } catch {
          // Ignore cleanup errors
        }
        this.connection = null;
      }

      // Build connection with real HubConnectionBuilder
      this.connection = new HubConnectionBuilder()
        .withUrl(this.hubUrl, {
          accessTokenFactory: () => this.currentToken || token,
        })
        .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
        .configureLogging(customSignalRLogger)
        .build();

      // Register lifecycle hooks
      this.connection.onreconnecting((error) => {
        console.warn('[SignalRService] SignalR Hub reconnecting...', error?.message || error);
        this.notifyStatusChange('reconnecting');
      });

      this.connection.onreconnected((connectionId) => {
        console.log('[SignalRService] SignalR Hub reconnected successfully. ID:', connectionId);
        this.notifyStatusChange('connected');
      });

      this.connection.onclose((error) => {
        if (error) {
          console.warn('[SignalRService] SignalR Hub connection closed with error:', error?.message || error);
        } else {
          console.log('[SignalRService] SignalR Hub connection closed gracefully');
        }
        this.notifyStatusChange('disconnected');
      });

      // Bind all registered event listeners to the new connection
      this.bindListenersToConnection();

      // Start the real connection to the ASP.NET Core backend
      await this.connection.start();
      console.log('[SignalRService] Connected successfully to SignalR Hub at:', this.hubUrl);
      this.notifyStatusChange('connected');
    } catch (err: any) {
      this.notifyStatusChange('disconnected');
      console.warn(
        `[SignalRService] Could not connect to SignalR Hub at ${this.hubUrl}. ` +
          `Ensure the ASP.NET Core backend is running at ${this.hubUrl} and SSL dev certificates are trusted in your browser. Details:`,
        err?.message || err
      );
      throw err;
    } finally {
      this.isConnecting = false;
    }
  }

  /**
   * Invokes a Hub method on the backend server.
   * Throws an error if not connected, matching standard SignalR behavior.
   */
  public async invoke<T = any>(methodName: string, ...args: any[]): Promise<T> {
    if (!this.connection || this.connection.state !== HubConnectionState.Connected) {
      const stateStr = this.connection ? this.connection.state : 'Disconnected';
      const errMsg = `[SignalRService] Hub is not connected (state: ${stateStr}). Cannot send data if the connection is not in the 'Connected' State.`;
      console.warn(errMsg);
      throw new Error(errMsg);
    }

    try {
      return await this.connection.invoke(methodName, ...args);
    } catch (err: any) {
      console.warn(`[SignalRService] Error invoking hub method '${methodName}':`, err?.message || err);
      throw err;
    }
  }

  /**
   * Subscribes to the "ReceiveNotification" event from the backend.
   * Expected payload from Hub: (message: string, doctorId: string, appointmentId: number)
   */
  public onReceiveNotification(callback: NotificationCallback): () => void {
    this.notificationListeners.add(callback);

    if (this.connection) {
      this.connection.on('ReceiveNotification', callback);
    }

    return () => {
      this.notificationListeners.delete(callback);
      if (this.connection) {
        this.connection.off('ReceiveNotification', callback);
      }
    };
  }

  /**
   * Subscribes to the "ReceiveMessage" event from the backend.
   * Expected payload from Hub: (senderId: string, message: string)
   */
  public onReceiveMessage(callback: MessageCallback): () => void {
    this.messageListeners.add(callback);

    if (this.connection) {
      this.connection.on('ReceiveMessage', callback);
    }

    return () => {
      this.messageListeners.delete(callback);
      if (this.connection) {
        this.connection.off('ReceiveMessage', callback);
      }
    };
  }

  /**
   * Invokes the "SendMessage" method on the Hub.
   * Parameters: (receiverId: string, message: string)
   */
  public async sendMessage(receiverId: string, message: string): Promise<void> {
    return this.invoke('SendMessage', receiverId, message);
  }

  /**
   * Generic event listener registration
   * Usage: signalRService.on('OnPatientJoined', (data) => ...)
   */
  public on(eventName: string, callback: (...args: any[]) => void): () => void {
    if (!this.eventListeners.has(eventName)) {
      this.eventListeners.set(eventName, new Set());
    }
    this.eventListeners.get(eventName)!.add(callback);

    if (this.connection) {
      this.connection.on(eventName, callback);
    }

    return () => {
      this.off(eventName, callback);
    };
  }

  /**
   * Generic event listener removal
   */
  public off(eventName: string, callback: (...args: any[]) => void): void {
    const listeners = this.eventListeners.get(eventName);
    if (listeners) {
      listeners.delete(callback);
      if (listeners.size === 0) {
        this.eventListeners.delete(eventName);
      }
    }
    if (this.connection) {
      this.connection.off(eventName, callback);
    }
  }

  /**
   * Subscribes to 'ReceiveEndConsultation' event from the Hub
   * When doctor concludes consultation: (status: string)
   */
  public onReceiveEndConsultation(callback: (status: any) => void): () => void {
    return this.on('ReceiveEndConsultation', callback);
  }

  /**
   * Subscribes to 'OnPatientJoined' event from the Hub
   */
  public onPatientJoined(callback: (data: any) => void): () => void {
    return this.on('OnPatientJoined', callback);
  }

  /**
   * Invokes 'PatientJoined' on the Hub
   */
  public async patientJoined(doctorId: string, appointmentId: number): Promise<void> {
    return this.invoke('PatientJoined', doctorId, appointmentId);
  }

  /**
   * Invokes 'NotifyPatientToJoin' on the Hub with 4 arguments:
   * (patientId, clinicName, doctorId, appointmentId)
   */
  public async notifyPatientToJoin(
    patientAppUserId: string,
    clinicName: string = 'CuraHealth Medical Center',
    doctorId?: string,
    appointmentId?: number
  ): Promise<void> {
    if (doctorId !== undefined && appointmentId !== undefined) {
      return this.invoke('NotifyPatientToJoin', patientAppUserId, clinicName, doctorId, appointmentId);
    }
    return this.invoke('NotifyPatientToJoin', patientAppUserId, clinicName);
  }

  /**
   * Invokes 'EndConsultation' on the Hub with 4 arguments:
   * (patientAppUserId, appointmentId, status, notes)
   */
  public async endConsultation(
    patientAppUserId: string,
    appointmentId: number,
    status: 'Completed' | 'Cancelled' | 'NoShow',
    notes: string = ''
  ): Promise<void> {
    return this.invoke('EndConsultation', patientAppUserId, appointmentId, status, notes);
  }

  /**
   * Stops the active SignalR connection
   */
  public async stopConnection(): Promise<void> {
    if (this.connection) {
      try {
        await this.connection.stop();
        console.log('[SignalRService] Connection stopped');
      } catch (err) {
        console.warn('[SignalRService] Error during stopConnection:', err);
      } finally {
        this.connection = null;
        this.notifyStatusChange('disconnected');
      }
    }
  }

  /**
   * Subscribes to connection status changes ('connected' | 'connecting' | 'reconnecting' | 'disconnected')
   */
  public onStatusChange(callback: StatusChangeCallback): () => void {
    this.statusListeners.add(callback);
    callback(this.status);
    return () => {
      this.statusListeners.delete(callback);
    };
  }

  /**
   * Update the target Hub URL
   */
  public setHubUrl(newUrl: string): void {
    this.hubUrl = newUrl;
    if (typeof window !== 'undefined') {
      localStorage.setItem('signalr_hub_url', newUrl);
    }
  }

  /**
   * Returns the current Hub URL
   */
  public getHubUrl(): string {
    return this.hubUrl;
  }

  private notifyStatusChange(status: SignalRConnectionStatus): void {
    this.statusListeners.forEach((listener) => {
      try {
        listener(status);
      } catch (e) {
        console.warn('[SignalRService] Status listener error:', e);
      }
    });
  }

  private bindListenersToConnection(): void {
    if (!this.connection) return;

    // Attach notification listeners
    this.notificationListeners.forEach((callback) => {
      this.connection?.on('ReceiveNotification', callback);
    });

    // Attach message listeners
    this.messageListeners.forEach((callback) => {
      this.connection?.on('ReceiveMessage', callback);
    });

    // Attach generic event listeners
    this.eventListeners.forEach((callbacks, eventName) => {
      callbacks.forEach((cb) => {
        this.connection?.on(eventName, cb);
      });
    });
  }
}

// Export singleton instance
export const signalRService = new SignalRService();
