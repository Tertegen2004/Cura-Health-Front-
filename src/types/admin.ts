export interface PendingDoctorItem {
  doctorId: number;
  fullName: string;
  licenseFileUrl: string;
  specialization?: string;
  email?: string;
  submittedAt?: string;
}

export interface PendingDoctor {
  id: string;
  firstName: string;
  lastName: string;
  specialization: string;
  email: string;
  age: number;
  phone: string;
  address: string;
  licenseFileUrl: string;
  licenseFileName: string;
  submissionDate: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface PendingDoctorsResponse {
  data: PendingDoctorItem[];
  pageSize: number;
  pageNumber: number;
  totalItems: number;
  totalpages?: number;
  totalPages?: number;
}

export interface VerifyDoctorPayload {
  doctorId: number;
  isApproved: boolean;
  rejectionReason: string | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
}
