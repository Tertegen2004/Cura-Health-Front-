import axios from 'axios';
import { PatientQueueItemDto, PatientQueuePageResult } from '../types/patientQueue';
import { getStoredAuthToken } from '../utils/tokenStorage';
import { getStoredPrescription } from './prescriptionApi';

export const PATIENT_QUEUE_API_BASE = 'https://localhost:7257';
export const PATIENT_QUEUE_ENDPOINT = `${PATIENT_QUEUE_API_BASE}/api/Doctor/patient-queue`;

/**
 * Normalizes an API response item to the strict TypeScript interface required:
 * {
 *   appointmentId: number,
 *   patientId: number,
 *   patientName: string,
 *   appointmentDate: string,
 *   dayOfWeek: string,
 *   timeSlot: string,
 *   status: string,
 *   hasPrescription: boolean
 * }
 */
export function mapPatientQueueItem(item: any): PatientQueueItemDto {
  const appointmentId = Number(
    item?.appointmentId ?? item?.AppointmentId ?? item?.id ?? item?.Id ?? 0
  );

  // Extract integer patientId strictly
  let patientId = 0;
  const rawPatientId =
    item?.patientId ??
    item?.PatientId ??
    item?.patient?.id ??
    item?.patient?.patientId;

  if (typeof rawPatientId === 'number' && Number.isInteger(rawPatientId)) {
    patientId = rawPatientId;
  } else if (typeof rawPatientId === 'string' && /^\d+$/.test(rawPatientId.trim())) {
    patientId = parseInt(rawPatientId.trim(), 10);
  }

  const patientName =
    item?.patientName ?? item?.PatientName ?? item?.patient?.name ?? 'Patient';

  const appointmentDate =
    item?.appointmentDate ??
    item?.AppointmentDate ??
    item?.date ??
    item?.Date ??
    new Date().toISOString();

  // Extract or derive dayOfWeek
  let dayOfWeek = item?.dayOfWeek ?? item?.DayOfWeek;
  if (!dayOfWeek) {
    try {
      const d = new Date(appointmentDate);
      dayOfWeek = isNaN(d.getTime())
        ? 'Today'
        : d.toLocaleDateString('en-US', { weekday: 'long' });
    } catch {
      dayOfWeek = 'Today';
    }
  }

  // Extract or derive timeSlot
  let timeSlot = item?.timeSlot ?? item?.TimeSlot ?? '';
  if (!timeSlot) {
    try {
      const d = new Date(appointmentDate);
      if (!isNaN(d.getTime())) {
        timeSlot = d.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        });
      }
    } catch {
      timeSlot = '09:00 AM';
    }
  }

  // Normalize status
  const status =
    item?.status ??
    item?.Status ??
    item?.appointmentStatus ??
    item?.AppointmentStatus ??
    'Scheduled';

  // Check hasPrescription from backend or local storage cache
  const apiHasPrescription =
    item?.hasPrescription === true ||
    item?.HasPrescription === true ||
    item?.has_prescription === true ||
    item?.hasPrescription === 'true' ||
    item?.HasPrescription === 'true';

  const localStored = Boolean(getStoredPrescription(appointmentId));
  const hasPrescription = apiHasPrescription || localStored;

  // Extract appUserId string (from backend PatientQueueDto appUserId / AppUserId)
  const appUserId = String(
    item?.appUserId ??
      item?.AppUserId ??
      item?.patientAppUserId ??
      item?.PatientAppUserId ??
      item?.userId ??
      item?.patient?.appUserId ??
      (patientId ? `pat-usr-${patientId}` : `pat-usr-${appointmentId}`)
  );

  return {
    appointmentId,
    patientId,
    appUserId,
    patientName,
    appointmentDate,
    dayOfWeek,
    timeSlot,
    status,
    hasPrescription,
    patientAppUserId: appUserId,
    clinicName: item?.clinicName ?? item?.ClinicName ?? 'CuraHealth Clinic',
    notes: item?.notes ?? item?.Notes,
  };
}

export interface FetchPatientQueueResponse {
  data: PatientQueuePageResult;
  isFallback: boolean;
  error?: string;
}

/**
 * Fallback patient queue data generator when the local ASP.NET server is offline.
 * Anchors realistic patients around the selected date.
 */
function getFallbackPatientQueue(dateStr: string): PatientQueueItemDto[] {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let parsedDay = 'Today';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      parsedDay = days[d.getDay()];
    }
  } catch {
    parsedDay = 'Today';
  }

  const baseQueue: PatientQueueItemDto[] = [
    {
      appointmentId: 301,
      patientId: 1,
      appUserId: 'pat-usr-001',
      patientName: 'Mariam Adel',
      appointmentDate: `${dateStr}T09:00:00`,
      dayOfWeek: parsedDay,
      timeSlot: '09:00 AM - 09:30 AM',
      status: 'Completed',
      hasPrescription: true,
      clinicName: 'CuraHealth Downtown',
      patientAppUserId: 'pat-usr-001',
      notes: 'Follow-up on hypertension management and blood chemistry results.',
    },
    {
      appointmentId: 302,
      patientId: 2,
      appUserId: 'pat-usr-002',
      patientName: 'Omar Hassan',
      appointmentDate: `${dateStr}T09:45:00`,
      dayOfWeek: parsedDay,
      timeSlot: '09:45 AM - 10:15 AM',
      status: 'Scheduled',
      hasPrescription: false,
      clinicName: 'CuraHealth Downtown',
      patientAppUserId: 'pat-usr-002',
      notes: 'Routine seasonal checkup and persistent migraine evaluation.',
    },
    {
      appointmentId: 303,
      patientId: 3,
      appUserId: 'pat-usr-003',
      patientName: 'Youssef Zaki',
      appointmentDate: `${dateStr}T10:30:00`,
      dayOfWeek: parsedDay,
      timeSlot: '10:30 AM - 11:00 AM',
      status: 'Scheduled',
      hasPrescription: false,
      clinicName: 'CuraHealth Downtown',
      patientAppUserId: 'pat-usr-003',
      notes: 'Post-operative wound review and dressing change assessment.',
    },
    {
      appointmentId: 304,
      patientId: 4,
      appUserId: 'pat-usr-004',
      patientName: 'Nourhan Ezzat',
      appointmentDate: `${dateStr}T11:15:00`,
      dayOfWeek: parsedDay,
      timeSlot: '11:15 AM - 11:45 AM',
      status: 'Completed',
      hasPrescription: true,
      clinicName: 'CuraHealth North Clinic',
      patientAppUserId: 'pat-usr-004',
      notes: 'Laboratory blood test analysis and thyroid dosage adjustment.',
    },
    {
      appointmentId: 305,
      patientId: 5,
      appUserId: 'pat-usr-005',
      patientName: 'Khaled Mostafa',
      appointmentDate: `${dateStr}T12:00:00`,
      dayOfWeek: parsedDay,
      timeSlot: '12:00 PM - 12:30 PM',
      status: 'Scheduled',
      hasPrescription: false,
      clinicName: 'CuraHealth Downtown',
      patientAppUserId: 'pat-usr-005',
      notes: 'Allergy testing and sinus congestion consultation.',
    },
    {
      appointmentId: 306,
      patientId: 6,
      appUserId: 'pat-usr-006',
      patientName: 'Salma El-Kady',
      appointmentDate: `${dateStr}T13:30:00`,
      dayOfWeek: parsedDay,
      timeSlot: '01:30 PM - 02:00 PM',
      status: 'Cancelled',
      hasPrescription: false,
      clinicName: 'CuraHealth Downtown',
      patientAppUserId: 'pat-usr-006',
      notes: 'Patient rescheduled due to travel conflict.',
    },
    {
      appointmentId: 307,
      patientId: 7,
      appUserId: 'pat-usr-007',
      patientName: 'Tariq Mansour',
      appointmentDate: `${dateStr}T14:15:00`,
      dayOfWeek: parsedDay,
      timeSlot: '02:15 PM - 02:45 PM',
      status: 'Scheduled',
      hasPrescription: false,
      clinicName: 'CuraHealth North Clinic',
      patientAppUserId: 'pat-usr-007',
      notes: 'Orthopedic evaluation for lower back discomfort.',
    },
  ];

  return baseQueue.map((item) => {
    const hasLocal = Boolean(getStoredPrescription(item.appointmentId));
    return {
      ...item,
      hasPrescription: item.hasPrescription || hasLocal,
    };
  });
}

/**
 * Fetch patient queue for the doctor on a specific date:
 * GET /api/Doctor/patient-queue?date={selectedDate}&pageNumber=1&pageSize=50
 */
export async function fetchPatientQueueApi(
  date: string,
  pageNumber: number = 1,
  pageSize: number = 50,
  token?: string | null
): Promise<FetchPatientQueueResponse> {
  const authToken = token || getStoredAuthToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const endpointPath = `/api/Doctor/patient-queue?date=${encodeURIComponent(
    date
  )}&pageNumber=${pageNumber}&pageSize=${pageSize}`;

  const primaryUrl = `${PATIENT_QUEUE_API_BASE}${endpointPath}`;

  try {
    const res = await axios.get(primaryUrl, {
      headers,
      timeout: 8000,
    });

    const rawData = res.data?.data ?? res.data?.items ?? res.data;
    if (Array.isArray(rawData)) {
      const mapped = rawData.map(mapPatientQueueItem);
      const totalItems =
        typeof res.data?.totalItems === 'number'
          ? res.data.totalItems
          : typeof res.data?.totalCount === 'number'
          ? res.data.totalCount
          : mapped.length;

      const totalPages =
        typeof res.data?.totalPages === 'number'
          ? res.data.totalPages
          : Math.max(1, Math.ceil(totalItems / pageSize));

      return {
        data: {
          data: mapped,
          pageNumber: Number(res.data?.pageNumber) || pageNumber,
          pageSize: Number(res.data?.pageSize) || pageSize,
          totalItems,
          totalPages,
        },
        isFallback: false,
      };
    }
  } catch (err: any) {
    console.warn(`GET ${primaryUrl} failed:`, err?.message);

    // Try relative endpoint as fallback
    try {
      const fallbackRes = await axios.get(endpointPath, {
        headers,
        timeout: 4000,
      });

      const rawData = fallbackRes.data?.data ?? fallbackRes.data?.items ?? fallbackRes.data;
      if (Array.isArray(rawData)) {
        const mapped = rawData.map(mapPatientQueueItem);
        const totalItems =
          typeof fallbackRes.data?.totalItems === 'number'
            ? fallbackRes.data.totalItems
            : mapped.length;

        return {
          data: {
            data: mapped,
            pageNumber,
            pageSize,
            totalItems,
            totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
          },
          isFallback: false,
        };
      }
    } catch {
      // ignore
    }
  }

  // Graceful fallback for offline demo / disconnected backend
  const fallbackList = getFallbackPatientQueue(date);
  const start = (pageNumber - 1) * pageSize;
  const pagedFallback = fallbackList.slice(start, start + pageSize);

  return {
    data: {
      data: pagedFallback,
      pageNumber,
      pageSize,
      totalItems: fallbackList.length,
      totalPages: Math.max(1, Math.ceil(fallbackList.length / pageSize)),
    },
    isFallback: true,
  };
}
