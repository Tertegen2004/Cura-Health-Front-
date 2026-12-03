export interface DoctorSchedule {
  day: string;
  startTime: string;
  endTime: string;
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
  avatarUrl?: string;
  experienceYears?: number;
  rating?: number;
  clinics: DoctorClinic[];
}

export interface FindDoctorsResponse {
  data: DoctorItem[];
  pageSize: number;
  pageNumber: number;
  totalItems: number;
  totalpages?: number;
  totalPages?: number;
}
