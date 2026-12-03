/**
 * Pure Angular Standalone Component: PatientSidebarComponent
 * Framework: Angular 17+ / 18+ Standalone Component
 * Styling: Tailwind CSS
 * Endpoint: https://localhost:7257/api/Appointments/My-Appointments
 */

export interface AppointmentDto {
  id: number;
  doctorName: string;
  specialization: string;
  clinicName: string;
  appointmentDate: string;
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

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  badge?: string | null;
  badgeColor?: string;
}

/*
@Component({
  selector: 'app-patient-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './patient-sidebar.component.html'
})
*/
export class PatientSidebarAngularComponent {
  activeNav: string = 'my-appointments';
  activeAppointmentsCount: number = 0;
  isLoading: boolean = false;

  constructor(private http: any) {}

  ngOnInit(): void {
    this.fetchActiveAppointments();
  }

  /**
   * 1. Make HTTP GET request to https://localhost:7257/api/Appointments/My-Appointments when component mounts.
   * 2. Calculate the number of active appointments by filtering the returned data array for items where appointmentStatus === 'Scheduled'.
   * 3. Replace the hardcoded "2" in the badge with this dynamic count variable.
   * 4. If the count is 0, hide the badge (or display 0 Active).
   */
  fetchActiveAppointments(): void {
    this.isLoading = true;
    const url = 'https://localhost:7257/api/Appointments/My-Appointments';

    this.http.get(url).subscribe({
      next: (response: PageResult<AppointmentDto>) => {
        const items = response?.data || [];
        // Filter for active appointments
        this.activeAppointmentsCount = items.filter(
          (apt) => apt.appointmentStatus === 'Scheduled'
        ).length;
        this.isLoading = false;
      },
      error: (err: any) => {
        console.warn('Failed to fetch appointments count from API:', err);
        this.isLoading = false;
      },
    });
  }

  /**
   * Dynamic badge getter:
   * Returns formatted badge e.g. "2 Active" if count > 0, or null to hide badge cleanly in Tailwind
   */
  get myAppointmentsBadge(): string | null {
    if (this.activeAppointmentsCount > 0) {
      return `${this.activeAppointmentsCount} Active`;
    }
    // If count is 0, hide badge cleanly
    return null;
  }
}
