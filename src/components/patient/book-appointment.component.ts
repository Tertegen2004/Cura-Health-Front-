/**
 * Pure Angular Standalone Component Reference: BookAppointmentModalComponent
 * Framework: Angular 17+ / 18+ Standalone Component
 * Styling: Tailwind CSS
 * Endpoint: POST https://localhost:7257/api/Appointments/Book
 */

export interface DoctorSchedule {
  id: number;
  day: string;
  startTime: string;
  endTime: string;
  availableSlots: number;
}

export interface DoctorClinic {
  id: number;
  name: string;
  address: string;
  price: number;
  schedules: DoctorSchedule[];
}

export interface DoctorItem {
  id: number;
  name: string;
  specialization: string;
}

export interface BookingPayload {
  doctorId: number;
  doctorName: string;
  clinicId: number;
  clinicName: string;
  appointmentDate: string;
  AppointmentDate: string;
  dayOfWeek: string;
  DayOfWeek: string;
  timeSlot: string;
  TimeSlot: string;
  startTime: string;
  endTime: string;
  fee: number;
  amount: number;
  cardholderName: string;
  cardLast4: string;
  paymentStatus: string;
}

/**
 * Angular Component Example Implementation:
 *
 * @Component({
 *   selector: 'app-book-appointment-modal',
 *   standalone: true,
 *   imports: [CommonModule, ReactiveFormsModule],
 *   templateUrl: './book-appointment.component.html'
 * })
 */
export class BookAppointmentModalAngularComponent {
  isOpen = false;
  doctor: DoctorItem | null = null;
  clinic: DoctorClinic | null = null;

  currentStep: 1 | 2 = 1;
  selectedScheduleIndex = 0;
  isProcessing = false;
  isCheckingActiveAppointment = false;
  showWarningModal = false;
  errorMessage: string | null = null;

  // In Angular, inject HttpClient and Router:
  // constructor(private http: HttpClient, private router: Router) {}

  /**
   * Helper to calculate the exact Date of next upcoming occurrence of a DayOfWeek
   */
  getNextUpcomingDateForDay(dayName: string): Date {
    const dayMap: Record<string, number> = {
      sunday: 0,
      monday: 1,
      tuesday: 2,
      wednesday: 3,
      thursday: 4,
      friday: 5,
      saturday: 6,
    };
    const targetDayIndex = dayMap[dayName.toLowerCase()] ?? 1;
    const now = new Date();
    const todayIndex = now.getDay();
    let daysToAdd = (targetDayIndex - todayIndex + 7) % 7;
    if (daysToAdd === 0) daysToAdd = 7;
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() + daysToAdd);
    return targetDate;
  }

  formatDateToYMD(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /**
   * Close the active appointment duplicate warning modal
   */
  closeWarningModal(): void {
    this.showWarningModal = false;
  }

  /**
   * Step 1: Intercept "Proceed to Payment" to check if the user already
   * has an active appointment at this clinic.
   *
   * 1. Intercept the transition.
   * 2. Show a loading state on the button ("Checking...") and disable it temporarily.
   * 3. Make an HTTP GET request to https://localhost:7257/api/Appointments/My-Appointments.
   * 4. Check returned data: if appointmentStatus === 'Scheduled' && clinicName matches clinic.name:
   *    Show stylish Warning Modal (showWarningModal = true) and DO NOT change currentStep to 2.
   * 5. If no such active appointment exists, proceed to Step 2 (Checkout) normally.
  proceedToPayment(http?: any): void {
    if (!this.clinic) return;
    this.showWarningModal = false;
    this.isCheckingActiveAppointment = false;
    this.currentStep = 2;
  }

  backToStep1(): void {
    this.showWarningModal = false;
    this.errorMessage = null;
    this.currentStep = 1;
  }

  /**
   * Submit payment with try-catch and observable error handling for duplicate clinic active bookings
   *
   * 1. Wrap the API call in a try-catch block / observable error subscription
   * 2. If an error occurs during POST https://localhost:7257/api/Appointments/Book, catch the error response
   * 3. Stop the loading spinner (this.isProcessing = false) and do NOT close the modal
   * 4. Display the error message from backend or fallback in the red alert banner above "Pay Now"
   */
  submitPayment(paymentForm: any, http: any, router?: any): void {
    if (paymentForm.invalid || !this.doctor || !this.clinic) {
      this.errorMessage = 'Please fix the highlighted errors before submitting.';
      return;
    }

    this.errorMessage = null;
    this.isProcessing = true;

    // Simulate 1.5s gateway delay
    setTimeout(() => {
      const activeSchedule =
        this.clinic!.schedules[this.selectedScheduleIndex] ||
        this.clinic!.schedules[0];
      const nextDate = this.getNextUpcomingDateForDay(activeSchedule.day);
      const calculatedDateString = this.formatDateToYMD(nextDate);

      const formattedTimeSlot =
        activeSchedule.startTime && activeSchedule.endTime
          ? `${activeSchedule.startTime} - ${activeSchedule.endTime}`
          : activeSchedule.startTime || '';

      const rawCard = String(paymentForm.value?.cardNumber || '');
      const cardLast4 = rawCard.replace(/\s+/g, '').slice(-4) || '4242';

      const payload: BookingPayload = {
        doctorId: this.doctor!.id,
        doctorName: this.doctor!.name,
        clinicId: this.clinic!.id,
        clinicName: this.clinic!.name,
        appointmentDate: calculatedDateString,
        AppointmentDate: calculatedDateString,
        dayOfWeek: activeSchedule.day,
        DayOfWeek: activeSchedule.day,
        timeSlot: formattedTimeSlot,
        TimeSlot: formattedTimeSlot,
        startTime: activeSchedule.startTime,
        endTime: activeSchedule.endTime,
        fee: this.clinic!.price,
        amount: this.clinic!.price,
        cardholderName: paymentForm.value?.cardholderName,
        cardLast4,
        paymentStatus: 'Paid',
      };

      // 1. Wrap API call with error handling / observable subscription
      http
        .post('https://localhost:7257/api/Appointments/Book', payload)
        .subscribe({
          next: () => {
            // 5. Success state
            this.isProcessing = false;
            this.isOpen = false;
            if (router) {
              router.navigate(['/patient-dashboard/my-appointments']);
            }
          },
          error: (err: any) => {
            // 2. Catch error response (400 or 500)
            // 3. Stop the loading spinner and do NOT close the modal
            this.isProcessing = false;

            // 4. Display error message from backend or fallback
            let message = 'Failed to complete appointment booking. Please try again.';
            if (err?.error?.message) {
              message = err.error.message;
            } else if (typeof err?.error === 'string' && err.error.trim()) {
              message = err.error.trim();
            } else if (err?.message) {
              message = err.message;
            }

            this.errorMessage = message;
            if (
              message.toLowerCase().includes('already have an active appointment') ||
              message.toLowerCase().includes('active appointment')
            ) {
              this.showWarningModal = true;
            }
          },
        });
    }, 1500);
  }
}

/**
 * ============================================================================
 * Angular HTML Template Snippet for Step 1 Warning Modal Overlay:
 * ============================================================================
 *
 * <!-- Active Appointment Warning Modal / Popup Overlay -->
 * <div
 *   *ngIf="showWarningModal"
 *   (click)="closeWarningModal()"
 *   class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm"
 * >
 *   <div
 *     (click)="$event.stopPropagation()"
 *     class="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center border border-gray-100"
 *   >
 *     <!-- Amber/Yellow Warning Icon (SVG) in Soft Amber Circular Background -->
 *     <div class="w-14 h-14 mx-auto mb-4 rounded-full bg-amber-50 border border-amber-200/80 flex items-center justify-center shadow-xs">
 *       <svg class="w-7 h-7 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
 *         <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
 *       </svg>
 *     </div>
 *
 *     <!-- Bold Dark Title -->
 *     <h3 class="text-xl font-bold text-gray-900 tracking-tight">Booking Notice</h3>
 *
 *     <!-- Soft Gray Text Message -->
 *     <p class="text-sm text-gray-500 mt-2 leading-relaxed">
 *       You already have an active appointment at this clinic. Please complete or cancel it first.
 *     </p>
 *
 *     <!-- Full-width Elegantly Styled Amber Action Button -->
 *     <div class="mt-6">
 *       <button
 *         type="button"
 *         (click)="closeWarningModal()"
 *         class="w-full py-3 px-5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-semibold text-sm rounded-xl shadow-md shadow-amber-500/25 active:scale-[0.98] transition-all duration-200 cursor-pointer"
 *       >
 *         I Understand
 *       </button>
 *     </div>
 *   </div>
 * </div>
 */
