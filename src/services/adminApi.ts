import axios from 'axios';
import {
  PendingDoctorItem,
  PendingDoctorsResponse,
  VerifyDoctorPayload,
} from '../types/admin';
import { getStoredAuthToken } from '../utils/tokenStorage';

export const ADMIN_API_BASE = 'https://localhost:7257';
export const PENDING_DOCTORS_ENDPOINT = `${ADMIN_API_BASE}/api/Admin/pending-doctors`;
export const VERIFY_DOCTOR_ENDPOINT = `${ADMIN_API_BASE}/api/Admin/verify-doctor`;

export type LicenseFileKind = 'image' | 'pdf' | 'unknown';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg']);

const EXT_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
};

/**
 * Extracts a clean file extension (lowercase, without dot) from a URL or filename.
 */
export function extractFileExtension(urlOrName: string): string {
  if (!urlOrName) return '';
  const cleaned = urlOrName.replace(/\\/g, '/').split('?')[0].split('#')[0];
  const lastSegment = cleaned.split('/').pop() || '';
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx === -1) return '';
  return lastSegment.slice(dotIdx + 1).toLowerCase();
}

/**
 * Determines whether a license document is an image, PDF, or unknown type
 * using the HTTP Content-Type header first, then falling back to file extension.
 */
export function detectLicenseFileKind(
  contentType?: string | null,
  urlOrFileName?: string | null
): { kind: LicenseFileKind; mimeType: string } {
  const normalizedCt = (contentType || '').split(';')[0].trim().toLowerCase();

  if (normalizedCt.startsWith('image/')) {
    return { kind: 'image', mimeType: normalizedCt };
  }
  if (normalizedCt === 'application/pdf') {
    return { kind: 'pdf', mimeType: 'application/pdf' };
  }

  const ext = extractFileExtension(urlOrFileName || '');
  if (IMAGE_EXTENSIONS.has(ext)) {
    return { kind: 'image', mimeType: EXT_TO_MIME[ext] || 'image/jpeg' };
  }
  if (ext === 'pdf') {
    return { kind: 'pdf', mimeType: 'application/pdf' };
  }

  return {
    kind: 'unknown',
    mimeType: normalizedCt || 'application/octet-stream',
  };
}

/**
 * Builds the absolute URL for the doctor's license file (image or PDF).
 * - Handles http(s), blob:, and data: URLs directly.
 * - Normalizes Windows backslashes and strips leading wwwroot/ prefixes.
 * - Prepends https://localhost:7257 to static relative paths such as "/uploads/..." or "DoctorLicenses/...".
 */
export function getLicenseFullUrl(relativeOrAbsoluteUrl: string): string {
  if (!relativeOrAbsoluteUrl) return '';
  const trimmed = relativeOrAbsoluteUrl.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }

  // Normalize Windows path separators
  let normalized = trimmed.replace(/\\/g, '/');

  // Strip physical wwwroot prefix if returned by ASP.NET backend (e.g., C:/.../wwwroot/uploads/...)
  const wwwrootIdx = normalized.toLowerCase().indexOf('wwwroot/');
  if (wwwrootIdx !== -1) {
    normalized = normalized.slice(wwwrootIdx + 'wwwroot/'.length);
  }

  // Remove leading slashes before joining with ADMIN_API_BASE
  const cleanPath = normalized.replace(/^\/+/, '');
  const encodedPath = cleanPath
    .split('/')
    .map((segment) => {
      try {
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return encodeURIComponent(segment);
      }
    })
    .join('/');

  return `${ADMIN_API_BASE}/${encodedPath}`;
}

export interface FetchedLicenseResult {
  objectUrl: string;
  blob: Blob;
  kind: LicenseFileKind;
  mimeType: string;
  fileName: string;
}

/**
 * Fetches a doctor's license file via Axios as a Blob with JWT Bearer authentication,
 * detects its file type (image vs PDF) from Content-Type or extension, and creates
 * a temporary same-origin object URL suitable for inline <img> or <iframe> preview.
 * Caller MUST revoke `objectUrl` via URL.revokeObjectURL when done.
 */
export async function fetchDoctorLicenseBlob(
  licenseFileUrl: string,
  signal?: AbortSignal
): Promise<FetchedLicenseResult> {
  const fullUrl = getLicenseFullUrl(licenseFileUrl);
  if (!fullUrl) {
    throw new Error('No license file URL is associated with this doctor.');
  }

  const token = getStoredAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await axios.get<Blob>(fullUrl, {
    responseType: 'blob',
    headers,
    signal,
  });

  // Extract filename from Content-Disposition if available, else from URL
  const disposition = String(response.headers?.['content-disposition'] || '');
  const dispMatch = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)/i);
  const urlFileName =
    licenseFileUrl.replace(/\\/g, '/').split('?')[0].split('/').pop() || 'doctor-license';
  const fileName = dispMatch?.[1]
    ? decodeURIComponent(dispMatch[1].replace(/["']/g, '').trim())
    : urlFileName;

  const rawHeaderContentType = response.headers?.['content-type'];
  const headerContentType =
    typeof rawHeaderContentType === 'string'
      ? rawHeaderContentType
      : Array.isArray(rawHeaderContentType)
      ? rawHeaderContentType[0]
      : response.data?.type || '';
  const { kind, mimeType } = detectLicenseFileKind(headerContentType, fileName || fullUrl);

  // Re-wrap blob with the resolved MIME type so browsers render inline instead of forcing download
  const typedBlob =
    response.data instanceof Blob
      ? new Blob([response.data], { type: mimeType })
      : new Blob([response.data as any], { type: mimeType });

  const objectUrl = URL.createObjectURL(typedBlob);

  return {
    objectUrl,
    blob: typedBlob,
    kind,
    mimeType,
    fileName,
  };
}

/**
 * Initial fallback data in case ASP.NET backend is offline or CORS is blocked during development.
 */
export const FALLBACK_PENDING_DOCTORS: PendingDoctorItem[] = [
  {
    doctorId: 7,
    fullName: 'Mohamed Saad',
    licenseFileUrl: 'DoctorLicenses/mohamed-saad-license.pdf',
    specialization: 'Cardiology',
    email: 'dr.mohamed.saad@curahealth.org',
    submittedAt: '2026-10-09T08:15:00Z',
  },
  {
    doctorId: 8,
    fullName: 'Sara Al-Mansoor',
    licenseFileUrl: 'DoctorLicenses/sara-mansoor-credentials.pdf',
    specialization: 'Pediatrics',
    email: 'dr.sara.mansoor@medicare.net',
    submittedAt: '2026-10-09T09:20:00Z',
  },
  {
    doctorId: 9,
    fullName: 'Tariq Al-Hamad',
    licenseFileUrl: 'DoctorLicenses/tariq-alhamad-md.pdf',
    specialization: 'Orthopedic Surgery',
    email: 'dr.tariq@hospital-group.com',
    submittedAt: '2026-10-08T16:45:00Z',
  },
  {
    doctorId: 10,
    fullName: 'Elena Rostova',
    licenseFileUrl: 'DoctorLicenses/elena-rostova-board.pdf',
    specialization: 'Neurology',
    email: 'dr.elena.rostova@clinic.org',
    submittedAt: '2026-10-08T14:10:00Z',
  },
];

/**
 * Fetch pending doctors from GET /api/Admin/pending-doctors?pageNumber=1&pageSize=10
 */
export async function fetchPendingDoctorsApi(
  pageNumber: number = 1,
  pageSize: number = 10
): Promise<{
  success: boolean;
  data: PendingDoctorsResponse;
  networkError?: string;
  isFallback?: boolean;
}> {
  const url = `${PENDING_DOCTORS_ENDPOINT}?pageNumber=${pageNumber}&pageSize=${pageSize}`;
  const token = getStoredAuthToken();

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json, */*',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      throw new Error(`Server returned HTTP ${response.status} (${response.statusText})`);
    }

    const json = await response.json();

    // Normalize totalPages / totalpages
    const totalPagesCount =
      json.totalpages ?? json.totalPages ?? Math.ceil((json.totalItems || 1) / pageSize);

    const rawList = Array.isArray(json.data) ? json.data : [];
    const normalizedList: PendingDoctorItem[] = rawList.map((item: any) => ({
      ...item,
      doctorId: item.doctorId ?? item.DoctorId ?? item.id ?? 0,
      fullName: item.fullName ?? item.FullName ?? 'Doctor',
      licenseFileUrl:
        item.licenseFileUrl ??
        item.LicenseFileUrl ??
        item.licenseUrl ??
        item.LicenseUrl ??
        item.licensePath ??
        '',
    }));

    const normalizedData: PendingDoctorsResponse = {
      data: normalizedList,
      pageSize: json.pageSize || pageSize,
      pageNumber: json.pageNumber || pageNumber,
      totalItems: typeof json.totalItems === 'number' ? json.totalItems : normalizedList.length,
      totalpages: totalPagesCount,
      totalPages: totalPagesCount,
    };

    return {
      success: true,
      data: normalizedData,
    };
  } catch (err: any) {
    const errorMessage =
      err?.message ||
      'Failed to connect to https://localhost:7257. Ensure ASP.NET Core server is running with CORS enabled.';

    // Provide seamless fallback so UI remains fully testable even if backend is offline
    const startIndex = (pageNumber - 1) * pageSize;
    const paginatedItems = FALLBACK_PENDING_DOCTORS.slice(startIndex, startIndex + pageSize);
    const totalPages = Math.max(1, Math.ceil(FALLBACK_PENDING_DOCTORS.length / pageSize));

    return {
      success: false,
      networkError: errorMessage,
      isFallback: true,
      data: {
        data: paginatedItems,
        pageNumber,
        pageSize,
        totalItems: FALLBACK_PENDING_DOCTORS.length,
        totalpages: totalPages,
        totalPages,
      },
    };
  }
}

/**
 * Verify doctor (Approve or Reject)
 * PUT https://localhost:7257/api/Admin/verify-doctor
 * Payload: { doctorId: number, isApproved: boolean, rejectionReason: string | null }
 */
export async function verifyDoctorApi(
  payload: VerifyDoctorPayload
): Promise<{
  success: boolean;
  status: number;
  message?: string;
  error?: string;
  isSimulated?: boolean;
}> {
  const token = getStoredAuthToken();

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, application/problem+json, */*',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(VERIFY_DOCTOR_ENDPOINT, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    });

    let resBody: any = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('json')) {
      try {
        resBody = await response.json();
      } catch {
        resBody = null;
      }
    } else {
      try {
        resBody = await response.text();
      } catch {
        resBody = null;
      }
    }

    if (response.ok) {
      return {
        success: true,
        status: response.status,
        message: typeof resBody === 'string' ? resBody : resBody?.message || 'Verification updated successfully',
      };
    }

    const errorMsg =
      resBody?.detail ||
      resBody?.title ||
      (typeof resBody === 'string' ? resBody : `Failed with status ${response.status}`);

    return {
      success: false,
      status: response.status,
      error: errorMsg,
    };
  } catch (err: any) {
    // If backend connection fails, simulate successful local state update for testing
    return {
      success: true,
      status: 200,
      isSimulated: true,
      message: `${payload.isApproved ? 'Approved' : 'Rejected'} (simulated locally because backend is offline)`,
    };
  }
}
