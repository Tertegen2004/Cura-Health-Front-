export interface PatientQueueItemDto {
  appointmentId: number;
  patientId: number;
  appUserId: string;
  patientName: string;
  appointmentDate: string;
  dayOfWeek: string;
  timeSlot: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled' | string;
  hasPrescription: boolean;
  patientAppUserId?: string;
  clinicName?: string;
  notes?: string;
}

export type PatientQueueDto = PatientQueueItemDto;

export interface PatientQueuePageResult {
  data: PatientQueueItemDto[];
  pageNumber: number;
  pageSize: number;
  totalItems: number;
  totalPages?: number;
}
