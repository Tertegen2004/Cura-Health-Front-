export interface PatientRegistrationModel {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  dateOfBirth: string; // ISO 8601 string, e.g. "2026-10-08T12:33:07.491Z"
  address: string;
  phone: string;
}

export interface StoredPatientRecord extends PatientRegistrationModel {
  id: string;
  registeredAt: string;
  patientRecordNumber: string;
}

export type FormFieldErrors = Partial<Record<keyof PatientRegistrationModel, string>>;

export interface PasswordCriteria {
  minLength: boolean;
  hasLowercase: boolean;
  hasUppercase: boolean;
  hasDigit: boolean;
  hasSpecialChar: boolean;
}

export interface SwaggerProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[] | string>;
  [key: string]: any; // for additionalProperties in Swagger 400 schema
}


