/**
 * Angular 17+ / 18+ Standalone Component: PatientNotificationBellComponent
 * Framework: Angular Standalone Component with HttpClient & SignalR
 * Styling: Tailwind CSS
 * Endpoints:
 *   - GET https://localhost:7257/api/Notifications/Unread
 *   - DELETE https://localhost:7257/api/Notifications/{id}/MarkAsRead
 * SignalR Events:
 *   - Listen: "ReceiveNotification" -> (message: string, doctorId: string, appointmentId: number)
 *   - Invoke: "PatientJoined", doctorId, appointmentId
 */

export interface PatientNotificationDto {
  id: number;
  title: string;
  message: string;
  relatedEntityId: number;
  doctorId?: string;
  createdAt?: string;
  read?: boolean;
}

/*
@Component({
  selector: 'app-patient-notification-bell',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './patient-notification-bell.component.html',
  styleUrls: ['./patient-notification-bell.component.css']
})
*/
export class PatientNotificationBellAngularComponent {
  endpointBase = 'https://localhost:7257/api/Notifications';

  // 1. State
  notifications: PatientNotificationDto[] = [];
  unreadCount: number = 0;
  isOpen: boolean = false;

  constructor(private http: any, private signalR?: any) {}

  ngOnInit(): void {
    const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
    if (token && this.signalR?.startConnection) {
      this.signalR
        .startConnection(token)
        .then(() => {
          console.log('[PatientNotificationBell] Connected to SignalR');
        })
        .catch((err: any) => {
          console.warn('[PatientNotificationBell] SignalR connection error:', err);
        });
    }

    this.fetchUnreadNotifications();
    this.setupSignalR();
  }

  // 2. Initialization (onMount)
  fetchUnreadNotifications(): void {
    const url = `${this.endpointBase}/Unread`;
    this.http.get(url).subscribe({
      next: (res: any) => {
        const data = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        this.notifications = data;
        this.unreadCount = this.notifications.length;
      },
      error: (err: any) => {
        console.warn('Failed to load notifications:', err);
      },
    });
  }

  setupSignalR(): void {
    if (!this.signalR) return;

    // Subscribe to SignalR ReceiveNotification event
    this.signalR.onReceiveNotification?.((...args: any[]) => {
      let msgText = 'Your doctor is waiting in the consultation room.';
      let docId = 'doctor-1';
      let apptId = 101;

      if (typeof args[0] === 'string') {
        msgText = args[0];
        if (args[1]) docId = String(args[1]);
        if (args[2]) apptId = typeof args[2] === 'number' ? args[2] : parseInt(args[2], 10) || 101;
      } else if (typeof args[0] === 'object' && args[0] !== null) {
        msgText = args[0].message || args[0].title || msgText;
        docId = args[0].doctorId || docId;
        apptId = args[0].appointmentId || apptId;
      }

      const newNotif: PatientNotificationDto = {
        id: Date.now(),
        title: 'Doctor Consultation Invite',
        message: msgText,
        relatedEntityId: apptId,
        doctorId: docId,
        createdAt: 'Just now',
        read: false,
      };

      this.notifications.unshift(newNotif);
      this.unreadCount = this.notifications.length;
    });
  }

  // 3. Actions
  toggleDropdown(): void {
    this.isOpen = !this.isOpen;
  }

  // In-flight delete tracker to temporarily disable click action and prevent double-clicks
  private pendingDeleteIds = new Set<number | string>();

  dismissNotification(notification: PatientNotificationDto): void {
    // 1. Immediately update local state so notification instantly disappears from dropdown and badge decreases
    this.notifications = this.notifications.filter((n) => n.id !== notification.id);
    this.unreadCount = this.notifications.length;

    // 2. Call DELETE /api/Notifications/{id}/MarkAsRead
    const idStr = String(notification.id);
    if (!idStr.startsWith('rt-') && !idStr.startsWith('signalr-')) {
      const url = `${this.endpointBase}/${notification.id}/MarkAsRead`;
      this.http.delete(url).subscribe({
        next: () => {},
        error: (err: any) => {
          console.warn('DELETE MarkAsRead notice:', err);
        },
      });
    }
  }

  markAllAsRead(): void {
    const items = [...this.notifications];
    this.notifications = [];
    this.unreadCount = 0;

    items.forEach((item) => {
      const idStr = String(item.id);
      if (!idStr.startsWith('rt-') && !idStr.startsWith('signalr-')) {
        const url = `${this.endpointBase}/${item.id}/MarkAsRead`;
        this.http.delete(url).subscribe({
          next: () => {},
          error: (err: any) => console.warn('DELETE MarkAsRead batch notice:', err),
        });
      }
    });
  }

  onNotificationClick(notification: PatientNotificationDto): void {
    // Check: before calling the DELETE endpoint, temporarily disable the notification's click action
    // to prevent accidental double-clicks that send multiple DELETE requests
    if (this.pendingDeleteIds.has(notification.id)) {
      return;
    }
    this.pendingDeleteIds.add(notification.id);

    // 1. Immediately update local state so notification instantly disappears from dropdown and badge decreases
    this.notifications = this.notifications.filter((n) => n.id !== notification.id);
    this.unreadCount = this.notifications.length;
    this.isOpen = false;

    // 2. Open chat or invoke navigation immediately without delay
    const appointmentId = notification.relatedEntityId || 101;
    const doctorId = notification.doctorId || 'doctor-1';

    if (this.signalR?.invoke) {
      this.signalR.invoke('PatientJoined', doctorId, appointmentId);
    }

    // 3. Make DELETE API call to remove notification from backend alongside opening chat
    const idStr = String(notification.id);
    if (!idStr.startsWith('rt-') && !idStr.startsWith('signalr-')) {
      const url = `${this.endpointBase}/${notification.id}/MarkAsRead`;
      this.http.delete(url).subscribe({
        next: () => {},
        error: (err: any) => {
          console.warn('DELETE MarkAsRead notice:', err);
        },
      });
    }
  }
}

/**
 * ============================================================================
 * Angular HTML Template (patient-notification-bell.component.html):
 * ============================================================================
 * 
 * <div class="relative">
 *   <!-- Bell Icon -->
 *   <button type="button" (click)="toggleDropdown()" class="relative p-2.5 rounded-2xl text-slate-500 hover:text-sky-600 hover:bg-sky-50 transition-colors border border-slate-200/60">
 *     <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
 *       <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
 *       <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
 *     </svg>
 *     <!-- Red Badge if unreadCount > 0 -->
 *     <span *ngIf="unreadCount > 0" class="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse shadow-sm">
 *       {{ unreadCount > 9 ? '9+' : unreadCount }}
 *     </span>
 *   </button>
 * 
 *   <!-- Dropdown Menu -->
 *   <div *ngIf="isOpen" class="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-100 z-50 overflow-hidden">
 *     <div class="px-4 py-3 border-b border-gray-100 bg-gray-50/60 flex items-center justify-between">
 *       <span class="text-xs font-bold text-gray-800">Notifications</span>
 *       <span *ngIf="unreadCount > 0" class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
 *         {{ unreadCount }} new
 *       </span>
 *     </div>
 * 
 *     <!-- List Items -->
 *     <div class="max-h-72 overflow-y-auto divide-y divide-gray-50 p-1">
 *       <div *ngIf="unreadCount === 0" class="py-8 px-4 text-center">
 *         <p class="text-xs font-semibold text-gray-700">No new notifications</p>
 *         <p class="text-[11px] text-gray-400 mt-0.5">You are all caught up!</p>
 *       </div>
 * 
 *       <div *ngFor="let item of notifications" (click)="onNotificationClick(item)"
 *         class="p-3 rounded-lg transition-colors cursor-pointer hover:bg-gray-50 flex flex-col gap-1">
 *         <div class="flex items-center justify-between">
 *           <span class="text-xs font-bold text-gray-900">{{ item.title }}</span>
 *         </div>
 *         <p class="text-xs text-gray-600 leading-snug">{{ item.message }}</p>
 *       </div>
 *     </div>
 *   </div>
 * </div>
 */
