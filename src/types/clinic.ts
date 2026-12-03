export interface ClinicSchedule {
  dayOfWeek: string;
  startTime: string; // e.g. "10:00:00"
  endTime: string;   // e.g. "14:00:00"
}

export interface ClinicItem {
  id: number;
  name: string;
  address: string;
  // Note: Backend JSON response specifies key "phone number" (with space) or "phoneNumber"
  'phone number'?: string;
  phoneNumber?: string;
  price: number;
  schedules: ClinicSchedule[];
  specialty?: string;
  status?: 'active' | 'temporary-closed' | 'open';
}

export interface MyClinicsResponse {
  data: ClinicItem[];
  pageNumber: number;
  pageSize: number;
  totalItems: number;
  totalPages?: number;
}

export interface CreateClinicScheduleDto {
  dayOfWeek: number | string; // 0-6 enum or string name
  startTime: string; // e.g. "10:00:00"
  endTime: string;   // e.g. "14:00:00"
}

export interface CreateClinicPayload {
  name: string;
  address: string;
  phoneNumber: string;
  price: number;
  schedules: CreateClinicScheduleDto[];
}

export interface CreateClinicResponse {
  data?: ClinicItem;
  id?: number;
  message?: string;
  success?: boolean;
}
