/**
 * Appointment Data Transfer Objects and Pagination Interfaces
 * Based on API contract: /api/Appointments/My-Appointments
 */

export interface AppointmentDto {
  id: number;
  doctorName: string;
  specialization: string;
  clinicName: string;
  clinicId?: number;
  appointmentDate: string; // ISO 8601 string, e.g., "2026-10-13T18:44:18.877"
  dayOfWeek: string;       // e.g., "Monday"
  timeSlot: string;        // e.g., "11:00 AM"
  appointmentStatus: 'Scheduled' | 'Completed' | 'Cancelled' | string;
  status?: 'Scheduled' | 'Completed' | 'Cancelled' | string;
  appointmentId?: number;
  amount: number;          // e.g., 230
  paymentStatus: 'Paid' | 'Unpaid' | 'Pending' | 'Refunded' | string;
  doctorNotes: string | null;
  hasPrescription?: boolean;
}

export interface PageResult<T = AppointmentDto> {
  data: T[];
  pageSize: number;
  pageNumber: number;
  totalItems: number;
  totalpages: number;
  totalPages?: number; // alias for safety
}
