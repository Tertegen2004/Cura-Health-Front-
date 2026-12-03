/**
 * Angular 17+ / 18+ Standalone Component: DoctorTodayAppointmentsComponent
 * Framework: Angular Standalone Component with CommonModule & HttpClient
 * Styling: Tailwind CSS
 * Endpoint: GET https://localhost:7257/api/Appointments/Doctor-Dashboard
 */

export interface DoctorTodayAppointmentDto {
  appointmentId: number;
  patientName: string;
  appUserId: string;
  patientAppUserId?: string;
  appointmentDate: string; // ISO date
  dayOfWeek: string;
  timeSlot: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled' | string;
}

export interface DoctorDashboardPageResult {
  data: DoctorTodayAppointmentDto[];
  pageSize: number;
  pageNumber: number;
  totalItems: number;
  totalpages?: number;
  totalPages?: number;
}

/*
@Component({
  selector: 'app-doctor-today-appointments',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './doctor-today-appointments.component.html',
  styleUrls: ['./doctor-today-appointments.component.css']
})
*/
export class DoctorTodayAppointmentsAngularComponent {
  endpoint = 'https://localhost:7257/api/Appointments/Doctor-Dashboard';

  appointments: DoctorTodayAppointmentDto[] = [];
  isLoading: boolean = false;
  errorMessage: string | null = null;

  pageNumber: number = 1;
  pageSize: number = 6;
  totalItems: number = 0;
  totalPages: number = 1;

  // 1. Consultation Real-time Chat State
  activeChat: DoctorTodayAppointmentDto | null = null;
  isPatientOnline: boolean = false;
  messages: Array<{ sender: 'doctor' | 'patient' | 'system'; text: string; time: string }> = [];
  isChatModalOpen: boolean = false;
  inputText: string = '';

  constructor(private http: any, private signalR?: any) {}

  ngOnInit(): void {
    this.fetchTodayAppointments(1);
    this.setupSignalRSubscriptions();
  }

  setupSignalRSubscriptions(): void {
    if (!this.signalR) return;

    // Subscribe to OnPatientJoined event
    this.signalR.on('OnPatientJoined', (payload: any) => {
      const payloadApptId = typeof payload === 'number' ? payload : payload?.appointmentId;
      if (!this.activeChat || !payloadApptId || payloadApptId === this.activeChat.appointmentId) {
        this.isPatientOnline = true;
        this.messages.push({
          sender: 'system',
          text: 'Patient has joined the consultation.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
      }
    });

    // Subscribe to ReceiveMessage event
    this.signalR.onReceiveMessage?.((senderId: string, message: string) => {
      this.messages.push({
        sender: 'patient',
        text: message,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    });
  }

  fetchTodayAppointments(page: number): void {
    this.isLoading = true;
    this.errorMessage = null;

    const url = `${this.endpoint}?pageNumber=${page}&pageSize=${this.pageSize}`;

    this.http.get(url).subscribe({
      next: (response: DoctorDashboardPageResult) => {
        this.appointments = response?.data || [];
        this.pageNumber = response?.pageNumber || page;
        this.totalItems = response?.totalItems || 0;
        this.totalPages = response?.totalPages || response?.totalpages || 1;
        this.isLoading = false;
      },
      error: (err: any) => {
        console.error('Failed to fetch today appointments:', err);
        this.errorMessage = 'Unable to load today’s appointments from the server.';
        this.isLoading = false;
      },
    });
  }

  nextPage(): void {
    if (this.pageNumber < this.totalPages) {
      this.fetchTodayAppointments(this.pageNumber + 1);
    }
  }

  previousPage(): void {
    if (this.pageNumber > 1) {
      this.fetchTodayAppointments(this.pageNumber - 1);
    }
  }

  /**
   * Actions & SignalR Integration for Start Consultation:
   * 1. Set activeChat to selected appointment.
   * 2. Call SignalRService.invoke('NotifyPatientToJoin', patientAppUserId, clinicName).
   * 3. Open the Chat Modal.
   */
  startConsultation(appointment: DoctorTodayAppointmentDto): void {
    this.activeChat = appointment;
    this.isPatientOnline = false;
    this.messages = [
      {
        sender: 'system',
        text: `Consultation session opened with ${appointment.patientName}. Waiting for patient to join...`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    this.isChatModalOpen = true;

    if (this.signalR?.invoke) {
      const doctorId = localStorage.getItem('doctorId') || 'doc-1';
      const appointmentId = Number(appointment.appointmentId || 0);
      this.signalR.invoke('NotifyPatientToJoin', appointment.appUserId, 'CuraHealth Clinic', doctorId, appointmentId);
    }
  }

  /**
   * Send message to patient via SignalR:
   * 1. Call SignalRService.invoke('SendMessage', patientAppUserId, messageText).
   * 2. Append message to messages as a 'doctor' message.
   */
  sendMessage(): void {
    const text = this.inputText.trim();
    if (!text || !this.isPatientOnline || !this.activeChat) return;

    this.messages.push({
      sender: 'doctor',
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    if (this.signalR?.invoke) {
      this.signalR.invoke('SendMessage', this.activeChat.patientAppUserId, text);
    }

    this.inputText = '';
  }

  closeChatModal(): void {
    this.isChatModalOpen = false;
    this.activeChat = null;
  }

  getInitials(name: string): string {
    if (!name) return 'PT';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  getStatusBadgeClass(status: string): string {
    switch (status?.toLowerCase()) {
      case 'scheduled':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'completed':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200/80';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200/80';
    }
  }
}

/**
 * ============================================================================
 * Angular HTML Template (doctor-today-appointments.component.html):
 * ============================================================================
 * 
 * <div class="space-y-6">
 *   <!-- Header -->
 *   <div class="bg-white rounded-2xl border border-slate-200/80 p-6 flex items-center justify-between">
 *     <div>
 *       <h2 class="text-xl font-black text-slate-900">Today's Appointments</h2>
 *       <p class="text-xs text-slate-500 mt-1">Live patient consultation schedule</p>
 *     </div>
 *     <button (click)="fetchTodayAppointments(pageNumber)" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200">
 *       Refresh
 *     </button>
 *   </div>
 * 
 *   <!-- Grid: 1 col mobile, 2 col tablet, 3 col desktop -->
 *   <div *ngIf="!isLoading && appointments.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
 *     <div *ngFor="let apt of appointments" class="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
 *       <div>
 *         <!-- Top Patient & Status -->
 *         <div class="flex items-start justify-between gap-3">
 *           <div class="flex items-center gap-3">
 *             <div class="w-12 h-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-bold text-sm">
 *               {{ getInitials(apt.patientName) }}
 *             </div>
 *             <div>
 *               <h4 class="font-bold text-slate-900 text-sm">{{ apt.patientName }}</h4>
 *               <span class="text-[11px] font-mono text-slate-400">ID: {{ apt.patientAppUserId }}</span>
 *             </div>
 *           </div>
 *           <span class="px-2.5 py-1 rounded-full text-[11px] font-bold border" [ngClass]="getStatusBadgeClass(apt.status)">
 *             {{ apt.status }}
 *           </span>
 *         </div>
 * 
 *         <!-- Time & Date -->
 *         <div class="mt-4 pt-3.5 border-t border-slate-100 space-y-2 text-xs">
 *           <div class="flex items-center gap-2 text-slate-900 font-semibold">
 *             <span>{{ apt.timeSlot }}</span>
 *           </div>
 *           <div class="text-slate-500">
 *             {{ apt.dayOfWeek }}, {{ apt.appointmentDate | date:'mediumDate' }}
 *           </div>
 *         </div>
 *       </div>
 * 
 *       <!-- Action -->
 *       <div class="mt-5 pt-3.5 border-t border-slate-100">
 *         <button *ngIf="apt.status === 'Scheduled'" (click)="startConsultation(apt)"
 *           class="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 transition-all">
 *           Start Consultation
 *         </button>
 *         <div *ngIf="apt.status !== 'Scheduled'" class="py-2 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
 *           {{ apt.status }}
 *         </div>
 *       </div>
 *     </div>
 *   </div>
 * 
 *   <!-- Empty State -->
 *   <div *ngIf="!isLoading && appointments.length === 0" class="bg-white rounded-3xl border border-slate-200/80 p-12 text-center max-w-lg mx-auto">
 *     <h3 class="text-lg font-bold text-slate-900">No Appointments Today</h3>
 *     <p class="text-xs text-slate-500 mt-2">You do not have any patient appointments scheduled for today.</p>
 *   </div>
 * 
 *   <!-- Pagination -->
 *   <div *ngIf="totalPages > 1" class="flex items-center justify-between bg-white rounded-2xl border border-slate-200/80 p-4">
 *     <p class="text-xs text-slate-500">Page {{ pageNumber }} of {{ totalPages }}</p>
 *     <div class="flex gap-2">
 *       <button (click)="previousPage()" [disabled]="pageNumber <= 1" class="p-2 border rounded-xl">Previous</button>
 *       <button (click)="nextPage()" [disabled]="pageNumber >= totalPages" class="p-2 border rounded-xl">Next</button>
 *     </div>
 *   </div>
 * 
 *   <!-- Real-time Chat Modal -->
 *   <div *ngIf="isChatModalOpen && activeChat" class="fixed inset-0 z-50 flex items-center justify-center p-4">
 *     <!-- Fixed Overlay -->
 *     <div (click)="closeChatModal()" class="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"></div>
 * 
 *     <!-- Chat Window -->
 *     <div class="relative z-50 bg-white rounded-2xl shadow-2xl w-full max-w-lg h-[600px] flex flex-col overflow-hidden">
 *       <!-- Header -->
 *       <div class="px-5 py-4 bg-teal-900 text-white flex items-center justify-between shrink-0">
 *         <div>
 *           <h3 class="font-bold text-sm">{{ activeChat.patientName }}</h3>
 *           <div class="flex items-center gap-1.5 mt-0.5 text-xs">
 *             <span *ngIf="!isPatientOnline" class="flex items-center gap-1 text-amber-300">
 *               <span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
 *               Waiting for patient...
 *             </span>
 *             <span *ngIf="isPatientOnline" class="flex items-center gap-1 text-emerald-300">
 *               <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
 *               Online
 *             </span>
 *           </div>
 *         </div>
 *         <button (click)="closeChatModal()" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700">
 *           End Consultation
 *         </button>
 *       </div>
 * 
 *       <!-- Body: Chat Bubbles -->
 *       <div class="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
 *         <div *ngFor="let msg of messages">
 *           <div *ngIf="msg.sender === 'system'" class="flex justify-center my-2">
 *             <span class="text-[11px] text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full">
 *               {{ msg.text }}
 *             </span>
 *           </div>
 *           <div *ngIf="msg.sender === 'doctor'" class="flex flex-col items-end">
 *             <div class="bg-teal-600 text-white rounded-2xl rounded-tr-xs px-4 py-2.5 max-w-[80%] text-xs">
 *               {{ msg.text }}
 *             </div>
 *             <span class="text-[9px] text-slate-400 mt-1">{{ msg.time }}</span>
 *           </div>
 *           <div *ngIf="msg.sender === 'patient'" class="flex flex-col items-start">
 *             <div class="bg-white border border-slate-200 text-slate-800 rounded-2xl rounded-tl-xs px-4 py-2.5 max-w-[80%] text-xs">
 *               {{ msg.text }}
 *             </div>
 *             <span class="text-[9px] text-slate-400 mt-1">{{ msg.time }}</span>
 *           </div>
 *         </div>
 *       </div>
 * 
 *       <!-- Footer: Input & Send Button -->
 *       <div class="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
 *         <input type="text" [(ngModel)]="inputText" [disabled]="!isPatientOnline"
 *           [placeholder]="isPatientOnline ? 'Type your consultation message...' : 'Waiting for patient to join...'"
 *           class="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs disabled:opacity-50" />
 *         <button (click)="sendMessage()" [disabled]="!isPatientOnline || !inputText.trim()"
 *           class="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold">
 *           Send
 *         </button>
 *       </div>
 *     </div>
 *   </div>
 * </div>
 */
