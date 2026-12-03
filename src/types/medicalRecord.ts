export type MedicalRecordType = 'Lab Result' | 'X-Ray' | 'MRI' | 'Ultrasound' | 'Other';

export interface MedicalRecordDto {
  id: number | string;
  patientId?: number | string;
  title: string;
  recordType: MedicalRecordType | string;
  description?: string;
  filePath?: string;
  fileName?: string;
  fileUrl?: string;
  fileType?: string;
  fileSizeBytes?: number;
  uploadedAt?: string;
  uploadDate?: string; // ISO string e.g. "2026-10-18T14:30:00.000Z"
  tags?: string[];
}

export interface PaginatedMedicalRecordsResponse {
  data: MedicalRecordDto[];
  pageNumber: number;
  pageSize: number;
  totalItems: number;
}

export interface UploadRecordPayload {
  title: string;
  recordType: string;
  description?: string;
  file: File;
}
