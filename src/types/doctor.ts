export interface DoctorRegistrationModel {
  firstName: string;
  lastName: string;
  specialization: string;
  email: string;
  age: string;
  address: string;
  phone: string;
  password: string;
  confirmPassword: string;
  licenseFile: File | null;
}

export type DoctorFormFieldErrors = Partial<Record<keyof DoctorRegistrationModel, string>>;

export interface StoredDoctorRecord {
  id: string;
  firstName: string;
  lastName: string;
  specialization: string;
  email: string;
  age: number;
  address: string;
  phone: string;
  licenseFileName: string;
  licenseFileSize: number;
  registeredAt: string;
}

export interface DoctorRegistrationApiResponse {
  message?: string;
  userId?: string | null;
  token?: string | null;
  refreshToken?: string | null;
  isAuthenticated?: boolean;
}
