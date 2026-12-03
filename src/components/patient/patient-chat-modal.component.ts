/**
 * Angular 17+ / 18+ Standalone Component: PatientChatModalComponent
 * Framework: Angular Standalone Component
 * Styling: Tailwind CSS
 * Integration: SignalR consultationHub
 */

export interface PatientChatMessage {
  sender: 'doctor' | 'patient' | 'system';
  text: string;
  time?: string;
}

/*
@Component({
  selector: 'app-patient-chat-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './patient-chat-modal.component.html',
  styleUrls: ['./patient-chat-modal.component.css']
})
*/
export class PatientChatModalAngularComponent {
  // Inputs / State
  isOpen: boolean = false;
  doctorId: string = '';
  appointmentId: number | null = null;
  doctorName: string = 'Doctor';

  messages: PatientChatMessage[] = [];
  inputText: string = '';
  isSending: boolean = false;

  constructor(private signalR?: any) {}

  /**
   * Called when modal opens:
   * 1. Immediately invoke SignalRService.invoke('PatientJoined', doctorId, appointmentId)
   * 2. Subscribe to ReceiveMessage from the doctor
   */
  openModal(doctorId: string, appointmentId: number, doctorName: string = ''): void {
    this.doctorId = doctorId;
    this.appointmentId = appointmentId;
    this.doctorName = (doctorName || '').replace(/^dr\.?\s+/i, '').replace(/^doctor$/i, '').trim();
    this.isOpen = true;
    this.messages = [
      {
        sender: 'system',
        text: `Connected to consultation room with Dr. ${this.doctorName || 'Doctor'}.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];

    // Notify doctor that patient has joined
    if (this.signalR?.invoke) {
      this.signalR.invoke('PatientJoined', doctorId, appointmentId);
    }

    // Subscribe to ReceiveMessage
    this.signalR?.onReceiveMessage?.((senderId: string, messageText: string) => {
      this.messages.push({
        sender: 'doctor',
        text: messageText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    });
  }

  /**
   * On "Send" click:
   * 1. Invoke SignalRService.invoke('SendMessage', doctorId, messageText)
   * 2. Append message locally as a 'patient' message
   */
  sendMessage(): void {
    const trimmed = this.inputText.trim();
    if (!trimmed || this.isSending) return;

    this.messages.push({
      sender: 'patient',
      text: trimmed,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    this.inputText = '';

    if (this.signalR?.invoke) {
      this.signalR.invoke('SendMessage', this.doctorId, trimmed);
    }
  }

  closeModal(): void {
    this.isOpen = false;
  }
}

/**
 * ============================================================================
 * Angular HTML Template (patient-chat-modal.component.html):
 * ============================================================================
 * 
 * <div *ngIf="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4">
 *   <!-- Fixed Overlay -->
 *   <div (click)="closeModal()" class="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"></div>
 * 
 *   <!-- Chat Window -->
 *   <div class="relative z-50 bg-white rounded-2xl shadow-2xl w-full max-w-lg h-[600px] flex flex-col overflow-hidden border border-slate-100">
 *     <!-- Header -->
 *     <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0 shadow-xs border-b border-slate-800">
 *       <div class="flex items-center gap-3">
 *         <div>
 *           <div class="flex items-center gap-2">
 *             <h3 class="font-bold text-sm text-white">Consultation Room</h3>
 *             <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
 *               <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
 *               Connected
 *             </span>
 *           </div>
 *           <p class="text-xs text-slate-400 mt-0.5">Doctor: Dr. {{ doctorName || 'Doctor' }}</p>
 *         </div>
 *       </div>
 * 
 *       <!-- Leave Button -->
 *       <button (click)="closeModal()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700">
 *         Leave
 *       </button>
 *     </div>
 * 
 *     <!-- Body: Scrollable chat area -->
 *     <div class="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
 *       <div *ngFor="let msg of messages">
 *         <!-- System Message -->
 *         <div *ngIf="msg.sender === 'system'" class="flex justify-center my-2">
 *           <span class="text-[11px] text-slate-500 bg-white border border-slate-200 px-3 py-1 rounded-full">
 *             {{ msg.text }}
 *           </span>
 *         </div>
 * 
 *         <!-- Patient Messages (aligned right, blue bubbles) -->
 *         <div *ngIf="msg.sender === 'patient'" class="flex flex-col items-end">
 *           <div class="bg-blue-600 text-white rounded-2xl rounded-tr-xs px-4 py-2.5 max-w-[80%] text-xs">
 *             {{ msg.text }}
 *           </div>
 *           <span *ngIf="msg.time" class="text-[9px] text-slate-400 mt-1">{{ msg.time }}</span>
 *         </div>
 * 
 *         <!-- Doctor Messages (aligned left, gray bubbles) -->
 *         <div *ngIf="msg.sender === 'doctor'" class="flex flex-col items-start">
 *           <span class="text-[10px] font-semibold text-slate-500 mb-1 px-1">Dr. {{ doctorName || 'Doctor' }}</span>
 *           <div class="bg-gray-100 text-gray-800 rounded-2xl rounded-tl-xs px-4 py-2.5 max-w-[80%] text-xs border border-gray-200/60">
 *             {{ msg.text }}
 *           </div>
 *           <span *ngIf="msg.time" class="text-[9px] text-slate-400 mt-1">{{ msg.time }}</span>
 *         </div>
 *       </div>
 *     </div>
 * 
 *     <!-- Footer: Input & Send Button -->
 *     <div class="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0">
 *       <input type="text" [(ngModel)]="inputText" placeholder="Type your message to the doctor..."
 *         class="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs" />
 *       <button (click)="sendMessage()" [disabled]="!inputText.trim()"
 *         class="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold">
 *         Send
 *       </button>
 *     </div>
 *   </div>
 * </div>
 */
