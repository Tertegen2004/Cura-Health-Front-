import { DoctorTodayAppointmentDto, DoctorDashboardPageResult } from '../types/doctorAppointment';
import { getStoredAuthToken } from '../utils/tokenStorage';
import { getStoredPrescription } from './prescriptionApi';

export const DOCTOR_DASHBOARD_ENDPOINT = 'https://localhost:7257/api/Appointments/Doctor-Dashboard';

export const DEFAULT_DOCTOR_APPOINTMENTS: DoctorTodayAppointmentDto[] = [
  {
    appointmentId: 101,
    patientId: 1,
    appUserId: 'pat-usr-001',
    patientName: 'Mariam Adel',
    patientAppUserId: 'pat-usr-001',
    appointmentDate: '2026-10-14T09:30:00.000',
    dayOfWeek: 'Wednesday',
    timeSlot: '09:30 AM - 10:00 AM',
    status: 'Scheduled',
    hasPrescription: false,
  },
  {
    appointmentId: 102,
    patientId: 2,
    appUserId: 'pat-usr-002',
    patientName: 'Omar Hassan',
    patientAppUserId: 'pat-usr-002',
    appointmentDate: '2026-10-14T10:15:00.000',
    dayOfWeek: 'Wednesday',
    timeSlot: '10:15 AM - 10:45 AM',
    status: 'Scheduled',
    hasPrescription: false,
  },
  {
    appointmentId: 103,
    patientId: 3,
    appUserId: 'pat-usr-003',
    patientName: 'Youssef Zaki',
    patientAppUserId: 'pat-usr-003',
    appointmentDate: '2026-10-14T11:00:00.000',
    dayOfWeek: 'Wednesday',
    timeSlot: '11:00 AM - 11:30 AM',
    status: 'Scheduled',
    hasPrescription: false,
  },
  {
    appointmentId: 104,
    patientId: 4,
    appUserId: 'pat-usr-004',
    patientName: 'Nourhan Ezzat',
    patientAppUserId: 'pat-usr-004',
    appointmentDate: '2026-10-14T12:00:00.000',
    dayOfWeek: 'Wednesday',
    timeSlot: '12:00 PM - 12:30 PM',
    status: 'Completed',
    hasPrescription: true,
  },
  {
    appointmentId: 105,
    patientId: 5,
    appUserId: 'pat-usr-005',
    patientName: 'Khaled Mostafa',
    patientAppUserId: 'pat-usr-005',
    appointmentDate: '2026-10-14T13:30:00.000',
    dayOfWeek: 'Wednesday',
    timeSlot: '01:30 PM - 02:00 PM',
    status: 'Scheduled',
    hasPrescription: false,
  },
  {
    appointmentId: 106,
    patientId: 6,
    appUserId: 'pat-usr-006',
    patientName: 'Salma El-Kady',
    patientAppUserId: 'pat-usr-006',
    appointmentDate: '2026-10-14T14:30:00.000',
    dayOfWeek: 'Wednesday',
    timeSlot: '02:30 PM - 03:00 PM',
    status: 'Completed',
    hasPrescription: false,
  },
];

/**
 * Normalizes an appointment object received from backend API or local mock,
 * guaranteeing correct property casing and boolean conversion for `hasPrescription`.
 */
export function mapDoctorAppointment(item: any): DoctorTodayAppointmentDto {
  const appointmentId = Number(
    item?.appointmentId ?? item?.AppointmentId ?? item?.id ?? item?.Id ?? 0
  );

  // Extract strict integer patientId (strictly rejects GUID strings like '952c245e-...')
  let patientId: number | undefined = undefined;
  const rawPatientId =
    item?.patientId ??
    item?.PatientId ??
    item?.patient?.id ??
    item?.patient?.patientId ??
    item?.patient?.PatientId ??
    item?.patientInfo?.id ??
    item?.patientInfo?.patientId;

  if (typeof rawPatientId === 'number' && Number.isInteger(rawPatientId) && rawPatientId > 0) {
    patientId = rawPatientId;
  } else if (typeof rawPatientId === 'string') {
    const trimmed = rawPatientId.trim();
    if (/^\d+$/.test(trimmed)) {
      const parsed = parseInt(trimmed, 10);
      if (Number.isInteger(parsed) && parsed > 0) {
        patientId = parsed;
      }
    }
  }

  // Preserve AppUserId (GUID / string identity)
  const appUserId = String(
    item?.appUserId ??
      item?.AppUserId ??
      item?.patientAppUserId ??
      item?.PatientAppUserId ??
      (typeof item?.patientId === 'string' && item.patientId.includes('-') ? item.patientId : '') ??
      (patientId ? `pat-usr-${patientId}` : `pat-usr-${appointmentId}`)
  );
  const patientAppUserId = appUserId;

  // Check if API returned hasPrescription (handle camelCase, PascalCase, or string boolean)
  const apiHasPrescription =
    item?.hasPrescription === true ||
    item?.HasPrescription === true ||
    item?.has_prescription === true ||
    item?.hasPrescription === 'true' ||
    item?.HasPrescription === 'true';

  // Check if prescription was stored locally (for offline / instant fallback persistence across reloads)
  const storedPrescription = getStoredPrescription(appointmentId);
  const localHasPrescription = Boolean(storedPrescription);

  const hasPrescription = apiHasPrescription || localHasPrescription;

  return {
    ...item,
    appointmentId,
    patientName: item?.patientName ?? item?.PatientName ?? 'Patient',
    appUserId,
    patientAppUserId,
    patientId,
    appointmentDate: item?.appointmentDate ?? item?.AppointmentDate ?? new Date().toISOString(),
    dayOfWeek: item?.dayOfWeek ?? item?.DayOfWeek ?? 'Today',
    timeSlot: item?.timeSlot ?? item?.TimeSlot ?? '',
    status: item?.status ?? item?.Status ?? item?.appointmentStatus ?? item?.AppointmentStatus ?? 'Scheduled',
    clinicName: item?.clinicName ?? item?.ClinicName,
    hasPrescription: Boolean(hasPrescription),
  };
}

export interface FetchDoctorDashboardResponse {
  data: DoctorDashboardPageResult;
  isFallback: boolean;
  error?: string;
}

/**
 * Fetch Today's Appointments for Doctor Dashboard
 * GET https://localhost:7257/api/Appointments/Doctor-Dashboard?pageNumber=1&pageSize=10
 */
export async function fetchDoctorDashboardApi(
  pageNumber: number = 1,
  pageSize: number = 10,
  token?: string | null
): Promise<FetchDoctorDashboardResponse> {
  const authToken = token || getStoredAuthToken();
  const url = new URL(DOCTOR_DASHBOARD_ENDPOINT);
  url.searchParams.append('pageNumber', String(pageNumber));
  url.searchParams.append('pageSize', String(pageSize));

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers,
    });

    if (!res.ok) {
      throw new Error(`HTTP Error ${res.status}: ${res.statusText}`);
    }

    const json = await res.json();

    // Verify response format and map each item to guarantee hasPrescription is parsed
    const rawList = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json)
      ? json
      : [];

    const appointments: DoctorTodayAppointmentDto[] = rawList.map(mapDoctorAppointment);

    const totalItems = typeof json?.totalItems === 'number' ? json.totalItems : appointments.length;
    const totalPages =
      typeof json?.totalPages === 'number'
        ? json.totalPages
        : typeof json?.totalpages === 'number'
        ? json.totalpages
        : Math.max(1, Math.ceil(totalItems / pageSize));

    return {
      data: {
        data: appointments,
        pageNumber: json?.pageNumber || pageNumber,
        pageSize: json?.pageSize || pageSize,
        totalItems,
        totalPages,
        totalpages: totalPages,
      },
      isFallback: false,
    };
  } catch (err: any) {
    console.warn(
      `GET ${DOCTOR_DASHBOARD_ENDPOINT} offline or returned error. Falling back to mock appointments:`,
      err?.message || err
    );

    // Calculate pagination slice for fallback and map to preserve any local prescriptions
    const totalItems = DEFAULT_DOCTOR_APPOINTMENTS.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const start = (pageNumber - 1) * pageSize;
    const paginated = DEFAULT_DOCTOR_APPOINTMENTS.slice(start, start + pageSize).map(mapDoctorAppointment);

    return {
      data: {
        data: paginated,
        pageNumber,
        pageSize,
        totalItems,
        totalPages,
        totalpages: totalPages,
      },
      isFallback: true,
      error: err?.message,
    };
  }
}
