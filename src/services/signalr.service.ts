/**
 * Angular Service: SignalRService
 * Framework: Angular 16+ / 17+ / 18+
 * Real-time SignalR Hub for Consultation: https://localhost:7257/consultationHub
 *
 * Install in Angular:
 *   npm i @microsoft/signalr
 *
 * Usage in Angular:
 *   constructor(private signalR: SignalRAngularService) {}
 *   ngOnInit() {
 *     this.signalR.startConnection(userToken);
 *     this.signalR.onReceiveNotification((notif) => console.log('Notification:', notif));
 *     this.signalR.onReceiveMessage((senderId, msg) => console.log('Message from:', senderId, msg));
 *   }
 */

import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';

export interface SignalRNotificationPayload {
  title?: string;
  message?: string;
  appointmentId?: number;
  timestamp?: string;
  [key: string]: any;
}

/*
@Injectable({
  providedIn: 'root'
})
*/
export class SignalRAngularService {
  private hubUrl = 'https://localhost:7257/consultationHub';
  public hubConnection: HubConnection | null = null;

  /**
   * 1. Start the SignalR connection using the provided JWT token
   */
  public async startConnection(token: string): Promise<void> {
    if (!token) {
      console.warn('[SignalRService] Token is required to start connection');
      return;
    }

    if (this.hubConnection && this.hubConnection.state === HubConnectionState.Connected) {
      console.log('[SignalRService] Already connected to hub');
      return;
    }

    // Build the connection using HubConnectionBuilder
    this.hubConnection = new HubConnectionBuilder()
      .withUrl(this.hubUrl, {
        accessTokenFactory: () => token,
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Information)
      .build();

    this.hubConnection.onreconnecting((err) => {
      console.warn('[SignalRService] Reconnecting to hub...', err);
    });

    this.hubConnection.onreconnected((connId) => {
      console.log('[SignalRService] Reconnected to hub:', connId);
    });

    this.hubConnection.onclose((err) => {
      console.warn('[SignalRService] Hub connection closed:', err);
    });

    try {
      await this.hubConnection.start();
      console.log('[SignalRService] Connection established successfully at', this.hubUrl);
    } catch (error: any) {
      console.warn('[SignalRService] Error starting connection:', error?.message || error);
    }
  }

  /**
   * 2. Listen to the "ReceiveNotification" event
   */
  public onReceiveNotification(callback: (notification: any) => void): void {
    if (!this.hubConnection) {
      console.warn('[SignalRService] Connection not initialized yet. Register after startConnection.');
      return;
    }
    this.hubConnection.on('ReceiveNotification', callback);
  }

  /**
   * 3. Listen to the "ReceiveMessage" event (senderId and message)
   */
  public onReceiveMessage(callback: (senderId: string, message: string) => void): void {
    if (!this.hubConnection) {
      console.warn('[SignalRService] Connection not initialized yet. Register after startConnection.');
      return;
    }
    this.hubConnection.on('ReceiveMessage', callback);
  }

  /**
   * 4. Invoke "SendMessage" method on the Hub
   */
  public async sendMessage(receiverId: string, message: string): Promise<void> {
    if (!this.hubConnection || this.hubConnection.state !== HubConnectionState.Connected) {
      throw new Error('[SignalRService] Hub connection is not in Connected state.');
    }

    try {
      await this.hubConnection.invoke('SendMessage', receiverId, message);
    } catch (error) {
      console.warn('[SignalRService] Failed to send message:', error);
      throw error;
    }
  }

  /**
   * Generic invoke method
   */
  public async invoke<T = any>(methodName: string, ...args: any[]): Promise<T> {
    if (!this.hubConnection) {
      throw new Error('[SignalRService] Hub connection not initialized.');
    }
    return this.hubConnection.invoke(methodName, ...args);
  }

  /**
   * Generic event listener registration
   */
  public on(eventName: string, callback: (...args: any[]) => void): void {
    if (this.hubConnection) {
      this.hubConnection.on(eventName, callback);
    }
  }

  /**
   * Notify patient to join
   */
  public async notifyPatientToJoin(patientAppUserId: string, clinicName: string = 'Clinic'): Promise<void> {
    return this.invoke('NotifyPatientToJoin', patientAppUserId, clinicName);
  }

  /**
   * Listen to OnPatientJoined
   */
  public onPatientJoined(callback: (data: any) => void): void {
    this.on('OnPatientJoined', callback);
  }

  /**
   * Stop the connection
   */
  public async stopConnection(): Promise<void> {
    if (this.hubConnection) {
      await this.hubConnection.stop();
      this.hubConnection = null;
    }
  }
}
