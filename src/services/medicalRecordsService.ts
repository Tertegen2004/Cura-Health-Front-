import axios from 'axios';
import {
  MedicalRecordDto,
  PaginatedMedicalRecordsResponse,
  UploadRecordPayload,
} from '../types/medicalRecord';
import { getStoredAuthToken } from '../utils/tokenStorage';

export const MEDICAL_RECORDS_API_BASE = 'https://localhost:7257';
const STORAGE_KEY = 'curahealth_medical_records';

/**
 * Retrieve user-uploaded records from local storage cache if any
 */
export function getStoredMedicalRecords(patientId?: number | string): MedicalRecordDto[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (patientId) {
          return parsed.filter(
            (r) => String(r.patientId) === String(patientId) || !r.patientId
          );
        }
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Error reading stored medical records cache:', err);
  }

  // Pure empty array - zero mock/fake data
  return [];
}

/**
 * Save user records list to local storage
 */
function saveStoredMedicalRecords(records: MedicalRecordDto[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('Failed to save medical records cache:', err);
  }
}

/**
 * Safely resolves a file path or URL into a fully-qualified URL for browser rendering.
 * Supports http, https, data:, blob:, and local ASP.NET server paths (e.g. /uploads/...).
 */
export function buildResolvedFileUrl(filePathOrUrl?: string): string {
  if (!filePathOrUrl) return '';
  const clean = String(filePathOrUrl).replace(/\\/g, '/').trim();
  if (!clean) return '';
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('data:') ||
    clean.startsWith('blob:')
  ) {
    return clean;
  }
  return `${MEDICAL_RECORDS_API_BASE}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

/**
 * Normalizes an API response item into MedicalRecordDto
 */
let recordCounter = 0;

function normalizeRecordItem(item: any, patientId?: number | string, index: number = 0): MedicalRecordDto {
  const rawPath = item?.filePath ?? item?.FilePath ?? item?.fileUrl ?? item?.FileUrl ?? '';
  const rawUrl = item?.fileUrl ?? item?.FileUrl ?? item?.filePath ?? item?.FilePath ?? '';
  const filePath = buildResolvedFileUrl(rawPath || rawUrl);
  const fileUrl = buildResolvedFileUrl(rawUrl || rawPath);
  const fileName =
    item?.fileName ??
    item?.FileName ??
    (rawPath ? String(rawPath).replace(/\\/g, '/').split('/').pop() : `${item?.title || 'Document'}.pdf`);
  const uploadedAt =
    item?.uploadedAt ??
    item?.UploadedAt ??
    item?.uploadDate ??
    item?.UploadDate ??
    new Date().toISOString();

  // Infer fileType from extension if missing
  const ext = (fileName || rawPath || '').toLowerCase().split('?')[0].split('.').pop() || '';
  let fileType = item?.fileType ?? item?.FileType;
  if (!fileType) {
    if (['jpg', 'jpeg'].includes(ext)) fileType = 'image/jpeg';
    else if (ext === 'png') fileType = 'image/png';
    else if (ext === 'webp') fileType = 'image/webp';
    else if (ext === 'pdf') fileType = 'application/pdf';
  }

  const uniqueGeneratedId = `rec-${Date.now()}-${++recordCounter}-${index}`;

  return {
    id: item?.id ?? item?.Id ?? uniqueGeneratedId,
    patientId: item?.patientId ?? item?.PatientId ?? patientId,
    title: item?.title ?? item?.Title ?? 'Medical Record',
    recordType: item?.recordType ?? item?.RecordType ?? 'Other',
    description: item?.description ?? item?.Description ?? '',
    filePath,
    fileUrl,
    fileName,
    fileType,
    fileSizeBytes: item?.fileSizeBytes ?? item?.FileSizeBytes,
    uploadedAt,
    uploadDate: uploadedAt,
    tags: Array.isArray(item?.tags) ? item.tags : undefined,
  };
}

/**
 * Safely extracts a numeric integer patientId from an object, string, or number.
 * Strictly rejects GUIDs (e.g., '952c245e-...') and AppUserIds.
 */
export function extractIntegerPatientId(source?: any): number | null {
  if (source === null || source === undefined || source === '') return null;

  // Direct integer check
  if (typeof source === 'number' && Number.isInteger(source) && source > 0) {
    return source;
  }

  // Pure digits string check (rejects any string containing hyphens or letters like GUIDs)
  if (typeof source === 'string') {
    const trimmed = source.trim();
    if (/^\d+$/.test(trimmed)) {
      const parsed = parseInt(trimmed, 10);
      if (Number.isInteger(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }

  // If passed an appointment or patient object
  if (typeof source === 'object') {
    const candidates = [
      source.patientId,
      source.PatientId,
      source.patient?.id,
      source.patient?.patientId,
      source.patient?.PatientId,
      source.patientInfo?.id,
      source.patientInfo?.patientId,
    ];

    for (const candidate of candidates) {
      if (candidate === null || candidate === undefined || candidate === '') continue;

      if (typeof candidate === 'number' && Number.isInteger(candidate) && candidate > 0) {
        return candidate;
      }

      if (typeof candidate === 'string') {
        const trimmed = candidate.trim();
        if (/^\d+$/.test(trimmed)) {
          const parsed = parseInt(trimmed, 10);
          if (Number.isInteger(parsed) && parsed > 0) {
            return parsed;
          }
        }
      }
    }
  }

  return null;
}

/**
 * Fetch all medical records for a patient:
 * GET /api/patients/me/medical-records (Patient view)
 * or GET /api/patients/{patientId}/medical-records (Doctor view - requires integer PatientId)
 */
export async function fetchMedicalRecordsApi(
  patientId?: number | string | null,
  customToken?: string | null
): Promise<MedicalRecordDto[]> {
  const token = customToken || getStoredAuthToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let endpointPath = '/api/patients/me/medical-records';
  if (patientId && patientId !== 'me') {
    const validIntId = extractIntegerPatientId(patientId);
    if (validIntId !== null) {
      endpointPath = `/api/patients/${validIntId}/medical-records`;
    } else {
      console.warn(
        `[medicalRecordsService] Invalid patientId "${patientId}" provided. Expected integer PatientId, not GUID. Skipping API call to prevent 400 Bad Request.`
      );
      return [];
    }
  }

  // 1. Try absolute backend URL
  const primaryEndpoint = `${MEDICAL_RECORDS_API_BASE}${endpointPath}`;
  try {
    const res = await axios.get(primaryEndpoint, {
      headers,
      timeout: 8000,
    });

    const rawData = res.data?.data ?? res.data;
    if (Array.isArray(rawData)) {
      return rawData.map((item, idx) => normalizeRecordItem(item, patientId || undefined, idx));
    }
  } catch (err: any) {
    console.warn(`GET ${primaryEndpoint} request failed:`, err?.message);

    // 2. Try relative endpoint in case of reverse proxy / same-origin routing
    try {
      const fallbackRes = await axios.get(endpointPath, {
        headers,
        timeout: 5000,
      });

      const fallbackData = fallbackRes.data?.data ?? fallbackRes.data;
      if (Array.isArray(fallbackData)) {
        return fallbackData.map((item, idx) => normalizeRecordItem(item, patientId || undefined, idx));
      }
    } catch {
      // ignore
    }
  }

  // Return user-uploaded local cache or empty array (no fake mock data)
  return getStoredMedicalRecords(patientId || undefined);
}

/**
 * Fetch paginated medical records:
 * Patient view:
 *   GET /api/patients/me/medical-records?pageNumber={page}&pageSize={size}
 *   (relies on JWT token without patientId in URL)
 * 
 * Doctor view:
 *   GET /api/patients/{patientId}/medical-records?pageNumber={page}&pageSize={size}
 *   (strictly requires integer PatientId, rejecting any GUID AppUserId)
 * 
 * Response format:
 * {
 *   "data": [...records],
 *   "pageNumber": 1,
 *   "pageSize": 5,
 *   "totalItems": 10
 * }
 */
export function fetchPaginatedMedicalRecordsApi(
  patientId: number | string,
  pageNumber: number,
  pageSize: number,
  token?: string | null
): Promise<PaginatedMedicalRecordsResponse>;
export function fetchPaginatedMedicalRecordsApi(
  pageNumber: number,
  pageSize: number
): Promise<PaginatedMedicalRecordsResponse>;
export async function fetchPaginatedMedicalRecordsApi(
  arg1: number | string = 1,
  arg2: number = 10,
  arg3?: number | string | null,
  arg4?: string | null
): Promise<PaginatedMedicalRecordsResponse> {
  let pageNumber = 1;
  let pageSize = 10;
  let targetPatientId: number | string | null = null;
  let tokenOverride: string | null = null;

  if (typeof arg3 === 'number') {
    // Doctor signature: fetchPaginatedMedicalRecordsApi(patientId, pageNumber, pageSize, token)
    targetPatientId = arg1;
    pageNumber = typeof arg2 === 'number' ? arg2 : Number(arg2) || 1;
    pageSize = arg3;
    tokenOverride = arg4 || null;
  } else if (typeof arg1 === 'string' && isNaN(Number(arg1))) {
    // String patientId (e.g., 'me'): fetchPaginatedMedicalRecordsApi('me', pageNumber, pageSize)
    targetPatientId = arg1;
    pageNumber = typeof arg2 === 'number' ? arg2 : 1;
    pageSize = typeof arg3 === 'number' ? arg3 : 10;
    tokenOverride = arg4 || null;
  } else {
    // Patient signature: fetchPaginatedMedicalRecordsApi(pageNumber, pageSize)
    pageNumber = typeof arg1 === 'number' ? arg1 : Number(arg1) || 1;
    pageSize = typeof arg2 === 'number' ? arg2 : 10;
    targetPatientId = null; // Uses /api/patients/me/medical-records
    tokenOverride = arg4 || null;
  }

  const token = tokenOverride || getStoredAuthToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Strict Integer Validation for Doctor's targetPatientId endpoint:
  // The backend strictly expects an integer in: GET /api/patients/{patientId}/medical-records
  // Passing a string/GUID like '952c245e-...' causes a 400 Bad Request.
  let endpointPath = '/api/patients/me/medical-records';
  if (targetPatientId !== null && targetPatientId !== undefined && targetPatientId !== 'me') {
    const validIntegerId = extractIntegerPatientId(targetPatientId);
    if (validIntegerId !== null) {
      endpointPath = `/api/patients/${validIntegerId}/medical-records`;
    } else {
      console.warn(
        `[medicalRecordsService] Invalid patientId "${targetPatientId}" provided. Expected an integer PatientId, not a GUID. Skipping API call to prevent 400 Bad Request.`
      );
      return {
        data: [],
        pageNumber,
        pageSize,
        totalItems: 0,
      };
    }
  }

  const primaryEndpoint = `${MEDICAL_RECORDS_API_BASE}${endpointPath}?pageNumber=${pageNumber}&pageSize=${pageSize}`;

  try {
    const res = await axios.get(primaryEndpoint, {
      headers,
      timeout: 8000,
    });

    if (res.data) {
      const dataArr: any[] = Array.isArray(res.data.data)
        ? res.data.data
        : Array.isArray(res.data)
        ? res.data
        : [];

      const normalizedData = dataArr.map((item, idx) =>
        normalizeRecordItem(item, targetPatientId || undefined, idx)
      );
      const total =
        typeof res.data.totalItems === 'number'
          ? res.data.totalItems
          : typeof res.data.totalCount === 'number'
          ? res.data.totalCount
          : normalizedData.length;

      return {
        data: normalizedData,
        pageNumber: Number(res.data.pageNumber) || pageNumber,
        pageSize: Number(res.data.pageSize) || pageSize,
        totalItems: total,
      };
    }
  } catch (err: any) {
    console.warn(`GET ${primaryEndpoint} failed:`, err?.message);

    // Try relative endpoint as fallback
    try {
      const relativeEndpoint = `${endpointPath}?pageNumber=${pageNumber}&pageSize=${pageSize}`;
      const relRes = await axios.get(relativeEndpoint, {
        headers,
        timeout: 5000,
      });

      if (relRes.data) {
        const dataArr: any[] = Array.isArray(relRes.data.data)
          ? relRes.data.data
          : Array.isArray(relRes.data)
          ? relRes.data
          : [];

        const normalizedData = dataArr.map((item, idx) =>
          normalizeRecordItem(item, targetPatientId || undefined, idx)
        );
        const total =
          typeof relRes.data.totalItems === 'number'
            ? relRes.data.totalItems
            : typeof relRes.data.totalCount === 'number'
            ? relRes.data.totalCount
            : normalizedData.length;

        return {
          data: normalizedData,
          pageNumber: Number(relRes.data.pageNumber) || pageNumber,
          pageSize: Number(relRes.data.pageSize) || pageSize,
          totalItems: total,
        };
      }
    } catch {
      // ignore
    }
  }

  // Fallback to locally uploaded records if any, otherwise empty array
  const stored = getStoredMedicalRecords(targetPatientId || undefined);
  const startIndex = (pageNumber - 1) * pageSize;
  const paged = stored.slice(startIndex, startIndex + pageSize);

  return {
    data: paged,
    pageNumber,
    pageSize,
    totalItems: stored.length,
  };
}

/**
 * Upload a medical record via POST /api/patients/{patientId}/medical-records
 * Expects multipart/form-data
 */
export async function uploadMedicalRecordApi(
  patientId: number | string = '1',
  payload: UploadRecordPayload
): Promise<MedicalRecordDto> {
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'multipart/form-data',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Construct standard FormData matching backend requirements
  const formData = new FormData();
  formData.append('Title', payload.title);
  formData.append('title', payload.title);
  formData.append('RecordType', payload.recordType);
  formData.append('recordType', payload.recordType);

  if (payload.description) {
    formData.append('Description', payload.description);
    formData.append('description', payload.description);
  }

  // Append file with both case variants for flexible ASP.NET model binding
  formData.append('File', payload.file, payload.file.name);
  formData.append('file', payload.file, payload.file.name);

  // Read file as Data URL for immediate preview
  const fileDataUrl = await readFileAsDataUrl(payload.file);

  const localRecord: MedicalRecordDto = {
    id: `rec-${Date.now()}`,
    patientId,
    title: payload.title.trim(),
    recordType: payload.recordType,
    description: payload.description?.trim(),
    fileName: payload.file.name,
    filePath: `/uploads/${payload.file.name}`,
    fileUrl: fileDataUrl,
    fileType: payload.file.type || 'application/pdf',
    fileSizeBytes: payload.file.size,
    uploadedAt: new Date().toISOString(),
    uploadDate: new Date().toISOString(),
    tags: [payload.recordType],
  };

  const validIntId = extractIntegerPatientId(patientId);
  const endpoint = validIntId
    ? `${MEDICAL_RECORDS_API_BASE}/api/patients/${validIntId}/medical-records`
    : `${MEDICAL_RECORDS_API_BASE}/api/patients/me/medical-records`;

  try {
    const res = await axios.post(endpoint, formData, {
      headers,
      timeout: 15000,
    });

    const serverRecord: any = res.data?.data || res.data;
    if (serverRecord && serverRecord.id) {
      const merged = normalizeRecordItem(
        {
          ...localRecord,
          ...serverRecord,
          fileUrl: serverRecord.fileUrl || serverRecord.filePath || fileDataUrl,
        },
        validIntId || undefined
      );
      persistNewRecordLocally(merged);
      return merged;
    }
  } catch (err: any) {
    console.warn(`POST ${endpoint} request failed:`, err?.message);
  }

  persistNewRecordLocally(localRecord);
  return localRecord;
}

/**
 * Add newly uploaded record to local storage cache
 */
function persistNewRecordLocally(record: MedicalRecordDto): void {
  const current = getStoredMedicalRecords(record.patientId);
  const updated = [record, ...current.filter((r) => String(r.id) !== String(record.id))];
  saveStoredMedicalRecords(updated);
}

/**
 * Delete a medical record:
 * DELETE /api/patients/{patientId}/medical-records/{recordId}
 */
export async function deleteMedicalRecordApi(
  patientId: number | string,
  recordId: number | string
): Promise<boolean> {
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const validIntId = extractIntegerPatientId(patientId);
  if (!validIntId) {
    console.warn('[medicalRecordsService] deleteMedicalRecordApi called without valid integer patientId');
    return false;
  }

  try {
    await axios.delete(
      `${MEDICAL_RECORDS_API_BASE}/api/patients/${validIntId}/medical-records/${recordId}`,
      {
        headers,
        timeout: 5000,
      }
    );
  } catch {
    // ignore
  }

  const current = getStoredMedicalRecords(patientId);
  const updated = current.filter((r) => String(r.id) !== String(recordId));
  saveStoredMedicalRecords(updated);
  return true;
}

/**
 * Helper to read file as base64 Data URL
 */
function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      resolve('');
    };
    reader.readAsDataURL(file);
  });
}
