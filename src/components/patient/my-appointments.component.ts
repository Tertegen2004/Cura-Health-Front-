/**
 * Pure Angular Standalone Component: MyAppointmentsComponent
 * Framework: Angular 17+ / 18+ Standalone Component
 * Styling: Tailwind CSS
 * Endpoint: /api/Appointments/My-Appointments
 */

export interface AppointmentDto {
  id: number;
  doctorName: string;
  specialization: string;
  clinicName: string;
  appointmentDate: string; // ISO 8601, e.g. "2026-10-13T18:44:18.877"
  dayOfWeek: string;
  timeSlot: string;
  appointmentStatus: 'Scheduled' | 'Completed' | 'Cancelled' | string;
  amount: number;
  paymentStatus: 'Paid' | 'Unpaid' | 'Pending' | string;
  doctorNotes: string | null;
}

export interface PageResult<T = AppointmentDto> {
  data: T[];
  pageSize: number;
  pageNumber: number;
  totalItems: number;
  totalpages: number;
  totalPages?: number;
}

/*
@Component({
  selector: 'app-my-appointments',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './my-appointments.component.html',
  styleUrls: ['./my-appointments.component.css']
})
*/
export class MyAppointmentsAngularComponent {
  // Active Tab: 'upcoming' | 'past'
  activeTab: 'upcoming' | 'past' = 'upcoming';

  // Appointments and pagination state
  appointments: AppointmentDto[] = [];
  isLoading: boolean = false;
  errorMessage: string | null = null;

  pageNumber: number = 1;
  pageSize: number = 10;
  totalItems: number = 0;
  totalPages: number = 1;

  constructor(private http: any) {}

  ngOnInit(): void {
    this.fetchAppointments(1);
  }

  /**
   * Service call using HttpClient logic
   */
  fetchAppointments(page: number): void {
    this.isLoading = true;
    this.errorMessage = null;

    const url = `https://localhost:7257/api/Appointments/My-Appointments?pageNumber=${page}&pageSize=${this.pageSize}`;

    this.http.get(url).subscribe({
      next: (response: PageResult<AppointmentDto>) => {
        this.appointments = response.data || [];
        this.pageNumber = response.pageNumber || page;
        this.pageSize = response.pageSize || 10;
        this.totalItems = response.totalItems || 0;
        this.totalPages = response.totalpages || response.totalPages || 1;
        this.isLoading = false;
      },
      error: (err: any) => {
        this.errorMessage = 'Failed to load appointments. Please try again.';
        this.isLoading = false;
      },
    });
  }

  // Tab Filtering
  get upcomingAppointments(): AppointmentDto[] {
    const now = new Date();
    return this.appointments.filter((apt) => {
      const isStatusUpcoming = apt.appointmentStatus === 'Scheduled';
      const isDateFuture = new Date(apt.appointmentDate) >= now;
      return isStatusUpcoming || isDateFuture;
    });
  }

  get pastAppointments(): AppointmentDto[] {
    const now = new Date();
    return this.appointments.filter((apt) => {
      const isStatusPast = apt.appointmentStatus === 'Completed' || apt.appointmentStatus === 'Cancelled';
      const isDatePast = new Date(apt.appointmentDate) < now;
      return isStatusPast || (isDatePast && apt.appointmentStatus !== 'Scheduled');
    });
  }

  get displayedAppointments(): AppointmentDto[] {
    return this.activeTab === 'upcoming' ? this.upcomingAppointments : this.pastAppointments;
  }

  setTab(tab: 'upcoming' | 'past'): void {
    this.activeTab = tab;
  }

  // Pagination Controls
  goToPreviousPage(): void {
    if (this.pageNumber > 1) {
      this.fetchAppointments(this.pageNumber - 1);
    }
  }

  goToNextPage(): void {
    if (this.pageNumber < this.totalPages) {
      this.fetchAppointments(this.pageNumber + 1);
    }
  }

  // Date and Time Formatter: "Mon, Oct 13, 2026 at 11:00 AM"
  formatDateTime(dateStr: string, timeSlot: string): string {
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return `${dateStr} at ${timeSlot}`;

      const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
      const month = date.toLocaleDateString('en-US', { month: 'short' });
      const day = date.getDate();
      const year = date.getFullYear();

      return `${weekday}, ${month} ${day}, ${year} at ${timeSlot}`;
    } catch {
      return `${dateStr} at ${timeSlot}`;
    }
  }

  // Dynamic Badge Color mapping
  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'Scheduled':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 ring-emerald-500/10';
      case 'Completed':
        return 'bg-slate-100 text-slate-700 border-slate-200 ring-slate-500/10';
      case 'Cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200/80 ring-rose-500/10';
      default:
        return 'bg-sky-50 text-sky-700 border-sky-200/80 ring-sky-500/10';
    }
  }
}
