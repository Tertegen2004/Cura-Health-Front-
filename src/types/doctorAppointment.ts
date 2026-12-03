export interface DoctorTodayAppointmentDto {
  appointmentId: number;
  patientName: string;
  appUserId: string;
  patientAppUserId?: string;
  patientId?: number;
  appointmentDate: string; // ISO date string, e.g. "2026-10-14T10:00:00.000"
  dayOfWeek: string;
  timeSlot: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled' | string;
  clinicName?: string;
  hasPrescription?: boolean;
}

export interface DoctorDashboardPageResult {
  data: DoctorTodayAppointmentDto[];
  pageSize: number;
  pageNumber: number;
  totalItems: number;
  totalpages?: number;
  totalPages?: number;
}
