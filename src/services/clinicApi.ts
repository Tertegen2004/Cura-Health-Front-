import {
  MyClinicsResponse,
  CreateClinicPayload,
  CreateClinicResponse,
  ClinicItem,
  ClinicSchedule,
} from '../types/clinic';
import { getStoredAuthToken } from '../utils/tokenStorage';

export const CLINIC_API_BASE = 'https://localhost:7257';
export const MY_CLINICS_ENDPOINT = `${CLINIC_API_BASE}/api/clinics/my-clinics`;
export const CREATE_CLINIC_ENDPOINT = `${CLINIC_API_BASE}/api/clinics/create`;

export interface FetchClinicsResult {
  data: MyClinicsResponse;
  status: number;
  isFallback: boolean;
  error?: string;
  tokenUsed: string | null;
}

/**
 * Fallback seed data matching the backend format accurately
 */
export const FALLBACK_MY_CLINICS: MyClinicsResponse = {
  data: [
    {
      id: 1,
      name: 'Al-Shifa Clinic',
      address: '123 Main St',
      'phone number': '01012345678',
      price: 250.0,
      schedules: [
        {
          dayOfWeek: 'Monday',
          startTime: '10:00:00',
          endTime: '14:00:00',
        },
        {
          dayOfWeek: 'Wednesday',
          startTime: '16:00:00',
          endTime: '22:00:00',
        },
      ],
    },
    {
      id: 2,
      name: 'Nile Specialized Healthcare Center',
      address: '45 Corniche El Nil, Maadi, Cairo',
      'phone number': '01123456789',
      price: 350.0,
      schedules: [
        {
          dayOfWeek: 'Sunday',
          startTime: '09:00:00',
          endTime: '15:00:00',
        },
        {
          dayOfWeek: 'Tuesday',
          startTime: '14:00:00',
          endTime: '20:00:00',
        },
        {
          dayOfWeek: 'Thursday',
          startTime: '11:00:00',
          endTime: '18:00:00',
        },
      ],
    },
    {
      id: 3,
      name: 'Al-Amal Heart & Vascular Care',
      address: '78 Abbas El Akkad St, Nasr City, Cairo',
      'phone number': '01234567890',
      price: 400.0,
      schedules: [
        {
          dayOfWeek: 'Saturday',
          startTime: '10:00:00',
          endTime: '16:00:00',
        },
        {
          dayOfWeek: 'Wednesday',
          startTime: '12:00:00',
          endTime: '18:00:00',
        },
      ],
    },
  ],
  pageNumber: 1,
  pageSize: 10,
  totalItems: 3,
};

/**
 * Fetches the doctor's clinics from GET /api/clinics/my-clinics?pageNumber=1&pageSize=10
 * Retrieves JWT from localStorage or sessionStorage and attaches Authorization: Bearer <token>.
 */
export async function fetchMyClinicsApi(
  pageNumber: number = 1,
  pageSize: number = 10,
  customToken?: string
): Promise<FetchClinicsResult> {
  const token = customToken !== undefined ? customToken : getStoredAuthToken();

  const url = `${MY_CLINICS_ENDPOINT}?pageNumber=${pageNumber}&pageSize=${pageSize}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const json = await res.json();
      return {
        data: {
          data: Array.isArray(json?.data) ? json.data : [],
          pageNumber: json?.pageNumber || pageNumber,
          pageSize: json?.pageSize || pageSize,
          totalItems: typeof json?.totalItems === 'number' ? json.totalItems : (json?.data?.length || 0),
          totalPages:
            json?.totalPages ||
            json?.totalpages ||
            Math.ceil((json?.totalItems || 0) / (json?.pageSize || pageSize || 10)) ||
            1,
        },
        status: res.status,
        isFallback: false,
        tokenUsed: token,
      };
    }

    // If server responded with error (e.g. 401 Unauthorized or 404), return status info
    let errorDetail = `Server responded with status ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson.message) errorDetail = errJson.message;
    } catch {
      // ignore
    }

    return {
      data: FALLBACK_MY_CLINICS,
      status: res.status,
      isFallback: true,
      error: errorDetail,
      tokenUsed: token,
    };
  } catch (err: any) {
    // Network / offline fallback for development preview
    return {
      data: FALLBACK_MY_CLINICS,
      status: 0,
      isFallback: true,
      error: err?.name === 'AbortError' ? 'Request timed out' : 'Backend server unreachable',
      tokenUsed: token,
    };
  }
}

export interface CreateClinicResult {
  success: boolean;
  status: number;
  data?: ClinicItem;
  rawResponse?: any;
  error?: string;
  rawError?: any;
  isSimulatedFallback?: boolean;
}

/**
 * Creates a new clinic via POST /api/clinics/create
 * - Sends Authorization: Bearer <token>
 * - Expected payload: { name, address, phoneNumber, price, schedules: [{ dayOfWeek, startTime, endTime }] }
 * - Do NOT send DoctorId (backend extracts it from the JWT token).
 */
export async function createClinicApi(
  payload: CreateClinicPayload,
  customToken?: string
): Promise<CreateClinicResult> {
  const token = customToken !== undefined ? customToken : getStoredAuthToken();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(CREATE_CLINIC_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      let json: any = {};
      try {
        json = await res.json();
      } catch {
        // Response may be empty 200 OK or 201 Created
      }

      // Map dayOfWeek back to string name if it was a numeric enum for consistent UI display
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const mappedSchedules = (payload.schedules || []).map((s) => ({
        dayOfWeek: typeof s.dayOfWeek === 'number' ? dayNames[s.dayOfWeek] || 'Monday' : String(s.dayOfWeek),
        startTime: s.startTime,
        endTime: s.endTime,
      }));

      const createdClinic: ClinicItem = {
        id: json?.id || json?.data?.id || Math.floor(Date.now() / 1000),
        name: payload.name,
        address: payload.address,
        phoneNumber: payload.phoneNumber,
        'phone number': payload.phoneNumber,
        price: payload.price,
        schedules: mappedSchedules,
        status: 'active',
      };

      return {
        success: true,
        status: res.status,
        data: createdClinic,
        rawResponse: json,
        isSimulatedFallback: false,
      };
    }

    // Server error (e.g. 409 Conflict, 400 Bad Request)
    let rawErrorJson: any = null;
    try {
      rawErrorJson = await res.json();
    } catch {
      rawErrorJson = {
        status: res.status,
        title: res.statusText || 'Error',
        detail: `Request failed with status ${res.status}`,
      };
    }

    // Throw structured error matching HttpErrorResponse format: err.status and err.error.detail
    const httpError: any = new Error(
      rawErrorJson?.detail ||
        rawErrorJson?.title ||
        rawErrorJson?.message ||
        `Request failed with status ${res.status}`
    );
    httpError.status = res.status;
    httpError.error = rawErrorJson;
    throw httpError;
  } catch (err: any) {
    // Re-throw real HTTP responses with status code (like 409 Conflict)
    if (err && typeof err.status === 'number') {
      throw err;
    }

    // In dev offline mode when backend localhost:7257 is unreachable:
    // If clinic name contains "conflict" or "overlap", simulate 409 Conflict response
    if (
      payload.name.toLowerCase().includes('conflict') ||
      payload.name.toLowerCase().includes('overlap')
    ) {
      const simulatedConflict: any = new Error(
        'Time overlap detected! You already have a clinic operating during one or more of these time slots.'
      );
      simulatedConflict.status = 409;
      simulatedConflict.error = {
        status: 409,
        title: 'Conflict Error',
        detail:
          'Time overlap detected! You already have a clinic operating during one or more of these time slots.',
      };
      throw simulatedConflict;
    }
    // Development preview offline simulation: allow local testing when localhost:7257 backend isn't running
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const mappedSchedules = (payload.schedules || []).map((s) => ({
      dayOfWeek: typeof s.dayOfWeek === 'number' ? dayNames[s.dayOfWeek] || 'Monday' : String(s.dayOfWeek),
      startTime: s.startTime,
      endTime: s.endTime,
    }));

    const createdClinic: ClinicItem = {
      id: Math.floor(Date.now() / 1000),
      name: payload.name,
      address: payload.address,
      phoneNumber: payload.phoneNumber,
      'phone number': payload.phoneNumber,
      price: payload.price,
      schedules: mappedSchedules,
      status: 'active',
    };

    return {
      success: true,
      status: 200,
      data: createdClinic,
      isSimulatedFallback: true,
      error: err?.name === 'AbortError' ? 'Request timed out' : 'Preview mode: simulated 200 OK',
    };
  }
}

export interface DeleteClinicResult {
  success: boolean;
  status: number;
  message?: string;
  error?: string;
  rawError?: any;
  isSimulatedFallback?: boolean;
}

export interface UpdateClinicResult {
  success: boolean;
  status: number;
  data?: ClinicItem;
  message?: string;
  error?: string;
  rawError?: any;
  isSimulatedFallback?: boolean;
}

/**
 * Sends PUT request to /api/clinics/{clinicId}
 * Payload matches Create form (name, address, phoneNumber, price, schedules).
 * Do NOT send id or doctorId in the body.
 * Passes JWT token securely in the Authorization: Bearer header.
 */
export async function updateClinicApi(
  clinicId: number | string,
  payload: CreateClinicPayload,
  customToken?: string
): Promise<UpdateClinicResult> {
  const token = customToken !== undefined ? customToken : getStoredAuthToken();
  const url = `${CLINIC_API_BASE}/api/clinics/${clinicId}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const mappedSchedules: ClinicSchedule[] = (payload.schedules || []).map((s) => ({
        dayOfWeek: typeof s.dayOfWeek === 'number' ? dayNames[s.dayOfWeek] || 'Monday' : String(s.dayOfWeek),
        startTime: s.startTime,
        endTime: s.endTime,
      }));

      const updatedClinic: ClinicItem = {
        id: typeof clinicId === 'string' ? parseInt(clinicId, 10) || 1 : clinicId,
        name: payload.name,
        address: payload.address,
        phoneNumber: payload.phoneNumber,
        'phone number': payload.phoneNumber,
        price: payload.price,
        schedules: mappedSchedules,
        status: 'active',
      };

      return {
        success: true,
        status: res.status,
        data: data?.data || updatedClinic,
        message: data?.message || `Clinic "${payload.name}" updated successfully`,
        isSimulatedFallback: false,
      };
    }

    // Backend returned non-2xx status code (such as 409 Conflict)
    let rawErrorJson: any = null;
    try {
      rawErrorJson = await res.json();
    } catch {
      rawErrorJson = {
        status: res.status,
        title: res.statusText || 'Error',
        detail: `Failed to update clinic (Status ${res.status})`,
      };
    }

    const errorMsg =
      rawErrorJson?.detail ||
      rawErrorJson?.message ||
      rawErrorJson?.title ||
      `Failed to update clinic (Status ${res.status})`;

    const httpError: any = new Error(errorMsg);
    httpError.status = res.status;
    httpError.error = rawErrorJson;
    throw httpError;
  } catch (err: any) {
    // Re-throw real HTTP errors so the caller can check err.status === 409
    if (err && typeof err.status === 'number') {
      throw err;
    }

    // Fallback simulation when localhost is not running
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const mappedSchedules: ClinicSchedule[] = (payload.schedules || []).map((s) => ({
      dayOfWeek: typeof s.dayOfWeek === 'number' ? dayNames[s.dayOfWeek] || 'Monday' : String(s.dayOfWeek),
      startTime: s.startTime,
      endTime: s.endTime,
    }));

    const updatedClinic: ClinicItem = {
      id: typeof clinicId === 'string' ? parseInt(clinicId, 10) || 1 : clinicId,
      name: payload.name,
      address: payload.address,
      phoneNumber: payload.phoneNumber,
      'phone number': payload.phoneNumber,
      price: payload.price,
      schedules: mappedSchedules,
      status: 'active',
    };

    return {
      success: true,
      status: 200,
      data: updatedClinic,
      message: `Clinic "${payload.name}" updated successfully (Preview Mode)`,
      isSimulatedFallback: true,
      error: err?.name === 'AbortError' ? 'Request timed out' : 'Preview mode: simulated 200 OK',
    };
  }
}

/**
 * Sends DELETE request to /api/clinics/{clinicId}
 * Passes JWT token securely in the Authorization: Bearer header.
 */
export async function deleteClinicApi(
  clinicId: number | string,
  customToken?: string
): Promise<DeleteClinicResult> {
  const token = customToken !== undefined ? customToken : getStoredAuthToken();
  const url = `${CLINIC_API_BASE}/api/clinics/${clinicId}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, {
      method: 'DELETE',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      return {
        success: true,
        status: res.status,
        message: data?.message || 'Clinic deleted successfully',
        isSimulatedFallback: false,
      };
    }

    // Backend returned non-2xx status code
    let rawErrorJson: any = null;
    try {
      rawErrorJson = await res.json();
    } catch {
      rawErrorJson = {
        status: res.status,
        title: res.statusText || 'Error',
        detail: `Failed to delete clinic (Status ${res.status})`,
      };
    }

    const errorMsg =
      rawErrorJson?.detail ||
      rawErrorJson?.message ||
      rawErrorJson?.title ||
      `Failed to delete clinic (Status ${res.status})`;

    const httpError: any = new Error(errorMsg);
    httpError.status = res.status;
    httpError.error = rawErrorJson;
    throw httpError;
  } catch (err: any) {
    // Re-throw real HTTP errors
    if (err && typeof err.status === 'number') {
      throw err;
    }

    // Offline / Dev fallback when backend localhost:7257 is not reachable
    return {
      success: true,
      status: 200,
      message: 'Clinic removed successfully (Preview Mode)',
      isSimulatedFallback: true,
    };
  }
}
