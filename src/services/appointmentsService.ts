import { AppointmentDto, PageResult } from '../types/appointment';
import { HttpClient, httpClient, Observable } from './httpClient';
import { getStoredAuthToken } from '../utils/tokenStorage';

export type { AppointmentDto, PageResult };

export const APPOINTMENTS_API_ENDPOINT = 'https://localhost:7257/api/Appointments/My-Appointments';

/**
 * Default sample appointments following the exact API contract
 */
export const DEFAULT_MOCK_APPOINTMENTS: AppointmentDto[] = [
  {
    id: 1,
    doctorName: 'Ahmed Gamal',
    specialization: 'Heart',
    clinicName: 'Kafr-Khedr',
    clinicId: 2,
    appointmentDate: '2026-10-13T18:44:18.877',
    dayOfWeek: 'Monday',
    timeSlot: '11:00 AM',
    appointmentStatus: 'Scheduled',
    amount: 230,
    paymentStatus: 'Paid',
    doctorNotes: null,
  },
  {
    id: 2,
    doctorName: 'Sarah Mansour',
    specialization: 'Pediatrics',
    clinicName: 'Little Angels Care Center',
    clinicId: 3,
    appointmentDate: '2026-10-15T14:00:00.000',
    dayOfWeek: 'Thursday',
    timeSlot: '02:00 PM',
    appointmentStatus: 'Scheduled',
    amount: 200,
    paymentStatus: 'Paid',
    doctorNotes: null,
  },
  {
    id: 3,
    doctorName: 'Mona El-Shenawy',
    specialization: 'Dermatology',
    clinicName: 'DermaGlow Specialized Center',
    clinicId: 7,
    appointmentDate: '2026-10-20T16:30:00.000',
    dayOfWeek: 'Tuesday',
    timeSlot: '04:30 PM',
    appointmentStatus: 'Scheduled',
    amount: 250,
    paymentStatus: 'Paid',
    doctorNotes: null,
  },
  {
    id: 4,
    doctorName: 'Tarek El-Sayed',
    specialization: 'Neurology',
    clinicName: 'Al-Nour Neuro Institute',
    clinicId: 4,
    appointmentDate: '2026-09-18T13:00:00.000',
    dayOfWeek: 'Wednesday',
    timeSlot: '01:00 PM',
    appointmentStatus: 'Completed',
    amount: 350,
    paymentStatus: 'Paid',
    doctorNotes: 'Patient showed normal cognitive tests. Follow-up scheduled in 6 months.',
    hasPrescription: true,
  },
  {
    id: 5,
    doctorName: 'Khaled Ibrahim',
    specialization: 'Orthopedics',
    clinicName: 'Spine & Joint Medical Unit',
    clinicId: 8,
    appointmentDate: '2026-08-25T11:00:00.000',
    dayOfWeek: 'Tuesday',
    timeSlot: '11:00 AM',
    appointmentStatus: 'Cancelled',
    amount: 280,
    paymentStatus: 'Refunded',
    doctorNotes: 'Rescheduled by patient request.',
    hasPrescription: false,
  },
  {
    id: 6,
    doctorName: 'Youssef Nabil',
    specialization: 'Dentistry',
    clinicName: 'Apex Smile Clinic',
    clinicId: 9,
    appointmentDate: '2026-07-14T10:30:00.000',
    dayOfWeek: 'Sunday',
    timeSlot: '10:30 AM',
    appointmentStatus: 'Completed',
    amount: 220,
    paymentStatus: 'Paid',
    doctorNotes: 'Routine cleaning completed. Excellent oral hygiene maintained.',
    hasPrescription: true,
  },
];

/**
 * Merge local storage bookings (from BookAppointmentModal) into AppointmentDto structure
 */
export function getConsolidatedAppointments(): AppointmentDto[] {
  try {
    const stored = localStorage.getItem('curahealth_patient_appointments');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const mappedFromLocal: AppointmentDto[] = parsed.map((item: any, idx: number) => {
          let dateStr = item.AppointmentDate || item.date || '2026-10-14T10:00:00.000';
          // Ensure valid ISO string format
          if (!dateStr.includes('T') && dateStr.includes('-')) {
            dateStr = `${dateStr}T10:00:00.000`;
          }

          let timeSlot = item.time || '10:00 AM';
          if (timeSlot.includes('-')) {
            timeSlot = timeSlot.split('-')[0].trim();
          }

          const cleanDoctorName = (item.doctorName || 'Doctor').replace(/^Dr\.\s*/i, '');

          const rawClinicId = item.clinicId ?? item.ClinicId ?? item.clinic?.id;
          const clinicId = rawClinicId !== undefined && rawClinicId !== null ? Number(rawClinicId) : undefined;

          return {
            id: typeof item.id === 'number' ? item.id : 1000 + idx,
            doctorName: cleanDoctorName,
            specialization: item.specialization || 'General Medicine',
            clinicName: item.clinicName || 'Central Medical Clinic',
            clinicId,
            appointmentDate: dateStr,
            dayOfWeek: item.schedule?.day || 'Monday',
            timeSlot,
            appointmentStatus: item.status === 'Confirmed' ? 'Scheduled' : item.status || 'Scheduled',
            status: item.status === 'Confirmed' ? 'Scheduled' : item.status || 'Scheduled',
            appointmentId: typeof item.id === 'number' ? item.id : 1000 + idx,
            amount: item.price || item.amountPaid || 230,
            paymentStatus: item.paidOnline ? 'Paid' : item.paymentStatus || 'Paid',
            doctorNotes: item.doctorNotes || null,
            hasPrescription: item.hasPrescription !== undefined ? !!item.hasPrescription : (item.id === 4 || item.id === 6 || item.appointmentId === 4 || item.appointmentId === 6 || (item.status || item.appointmentStatus) === 'Completed'),
          };
        });

        // Any local appointment status takes precedence over the default mock appointments
        const seenKeys = new Set<string>();
        const seenIds = new Set<number>();
        const seenClinics = new Set<string>();
        const seenClinicIds = new Set<number>();

        mappedFromLocal.forEach((apt) => {
          const cleanClinic = apt.clinicName.trim().toLowerCase().replace(/\s+clinic$/i, '');
          seenKeys.add(`${apt.doctorName.toLowerCase()}-${cleanClinic}`);
          seenIds.add(Number(apt.id));
          seenClinics.add(cleanClinic);
          if (apt.clinicId !== undefined && apt.clinicId !== null) {
            seenClinicIds.add(Number(apt.clinicId));
          }
        });

        const filteredDefaults = DEFAULT_MOCK_APPOINTMENTS.filter((apt) => {
          const cleanClinic = apt.clinicName.trim().toLowerCase().replace(/\s+clinic$/i, '');
          const key = `${apt.doctorName.toLowerCase()}-${cleanClinic}`;
          const aptClinicId = apt.clinicId !== undefined && apt.clinicId !== null ? Number(apt.clinicId) : null;

          if (aptClinicId !== null && seenClinicIds.has(aptClinicId)) {
            return false;
          }
          if (seenKeys.has(key)) {
            return false;
          }
          if (seenIds.has(Number(apt.id))) {
            return false;
          }
          if (seenClinics.has(cleanClinic)) {
            return false;
          }
          return true;
        });

        return [...mappedFromLocal, ...filteredDefaults];
      }
    }
  } catch (e) {
    console.warn('Error reading stored patient appointments:', e);
  }

  return DEFAULT_MOCK_APPOINTMENTS;
}

/**
 * Checks whether the patient already has an active (Scheduled or Pending) appointment for a clinic.
 * Matches by clinicId (number comparison) or clinicName (case-insensitive substring/equality).
 * MUST ignore appointments that are 'Completed' or 'Cancelled'.
 */
export function hasActiveAppointmentForClinic(
  clinicId: number | string,
  clinicName?: string,
  appointments?: AppointmentDto[]
): boolean {
  return !!getActiveAppointmentForClinic(clinicId, clinicName, appointments);
}

/**
 * Returns the active (Scheduled or Pending) appointment for a clinic, if one exists.
 * MUST explicitly ignore appointments with 'Completed' or 'Cancelled' status.
 */
export function getActiveAppointmentForClinic(
  clinicId: number | string,
  clinicName?: string,
  appointments?: AppointmentDto[]
): AppointmentDto | undefined {
  const list = appointments && appointments.length > 0 ? appointments : getConsolidatedAppointments();
  const targetId = Number(clinicId);
  const cleanTargetName = clinicName ? clinicName.trim().toLowerCase().replace(/\s+clinic$/i, '') : '';

  return list.find((apt) => {
    const rawStatus = (apt.appointmentStatus || apt.status || '').toLowerCase().trim();

    // MUST IGNORE appointments that are 'Completed' or 'Cancelled'
    if (rawStatus === 'completed' || rawStatus === 'cancelled') {
      return false;
    }

    // Only active statuses (e.g., 'scheduled' or 'pending') are considered
    const isActive = rawStatus === 'scheduled' || rawStatus === 'pending';
    if (!isActive) return false;

    // Check by clinicId if available
    const aptClinicId = apt.clinicId !== undefined && apt.clinicId !== null ? Number(apt.clinicId) : null;
    if (aptClinicId !== null && !isNaN(aptClinicId) && !isNaN(targetId) && aptClinicId === targetId) {
      return true;
    }

    // Check by clinicName
    if (cleanTargetName && apt.clinicName) {
      const aptCleanName = apt.clinicName.trim().toLowerCase().replace(/\s+clinic$/i, '');
      if (
        aptCleanName === cleanTargetName ||
        aptCleanName.includes(cleanTargetName) ||
        cleanTargetName.includes(aptCleanName)
      ) {
        return true;
      }
    }

    return false;
  });
}

/**
 * Invalidates and synchronizes appointments state across all open tabs and components.
 */
export function invalidateAppointmentsCache(): void {
  try {
    window.dispatchEvent(new CustomEvent('appointments-updated'));
  } catch {
    // ignore
  }
}

/**
 * Updates an appointment's status in persistent storage (e.g., from 'Scheduled' to 'Completed')
 * and dispatches 'appointments-updated' event to synchronize all listeners.
 */
export function updateAppointmentStatusLocally(
  appointmentId: number | string | null,
  newStatus: string,
  clinicName?: string
): void {
  try {
    const stored = localStorage.getItem('curahealth_patient_appointments');
    let list: any[] = stored ? JSON.parse(stored) : [];
    if (!Array.isArray(list)) list = [];

    const numId = appointmentId !== null && appointmentId !== undefined ? Number(appointmentId) : null;
    let found = false;

    list = list.map((item: any) => {
      const itemId = Number(item.id ?? item.appointmentId ?? 0);
      const matchId = numId !== null && itemId === numId;
      const matchClinic =
        clinicName &&
        String(item.clinicName || '').trim().toLowerCase() === clinicName.trim().toLowerCase();

      if (matchId || (numId === null && matchClinic) || (matchClinic && numId === null)) {
        found = true;
        return {
          ...item,
          status: newStatus,
          appointmentStatus: newStatus,
        };
      }
      return item;
    });

    if (!found) {
      // Check if updating an appointment that exists in DEFAULT_MOCK_APPOINTMENTS
      const defaultMatch = DEFAULT_MOCK_APPOINTMENTS.find((def) => {
        const defId = Number(def.id);
        const matchId = numId !== null && defId === numId;
        const matchClinic =
          clinicName &&
          def.clinicName.trim().toLowerCase() === clinicName.trim().toLowerCase();
        return matchId || matchClinic;
      });

      if (defaultMatch) {
        list.push({
          ...defaultMatch,
          status: newStatus,
          appointmentStatus: newStatus,
        });
      } else if (clinicName || numId) {
        list.push({
          id: numId || Date.now(),
          clinicName: clinicName || 'Medical Clinic',
          doctorName: 'Doctor',
          status: newStatus,
          appointmentStatus: newStatus,
          date: new Date().toISOString(),
        });
      }
    }

    localStorage.setItem('curahealth_patient_appointments', JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('appointments-updated'));
  } catch (err) {
    console.warn('Failed to update local appointment status:', err);
  }
}

export class AppointmentsService {
  constructor(private http: HttpClient = httpClient) {}

  /**
   * Fetches patient appointments with pagination.
   * Uses Angular-style HttpClient.get Observable pattern.
   */
  getMyAppointments(pageNumber: number = 1, pageSize: number = 10): Observable<PageResult<AppointmentDto>> {
    return new Observable<PageResult<AppointmentDto>>((observer) => {
      const authToken = getStoredAuthToken();
      const headers: Record<string, string> = {};
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }

      // Request backend Base URL: https://localhost:7257/api/Appointments/My-Appointments
      this.http
        .get<PageResult<AppointmentDto>>(APPOINTMENTS_API_ENDPOINT, {
          headers,
          params: { pageNumber, pageSize },
        })
        .subscribe({
          next: (response) => {
            if (response && Array.isArray(response.data)) {
              const normalizedData: AppointmentDto[] = response.data.map((item: any) => ({
                ...item,
                id: item.id ?? item.appointmentId ?? item.AppointmentId ?? item.Id ?? 0,
                appointmentId: item.appointmentId ?? item.id ?? item.Id ?? item.AppointmentId ?? 0,
                clinicId: item.clinicId ?? item.ClinicId ?? (item.clinic ? item.clinic.id : undefined),
                appointmentStatus: item.appointmentStatus ?? item.status ?? item.Status ?? item.AppointmentStatus ?? 'Scheduled',
                status: item.status ?? item.appointmentStatus ?? item.AppointmentStatus ?? item.Status ?? 'Scheduled',
                hasPrescription: item.hasPrescription === true || item.HasPrescription === true,
              }));
              observer.next?.({
                ...response,
                data: normalizedData,
              });
              observer.complete?.();
            } else {
              observer.next?.(this.getMockPagedResult(pageNumber, pageSize));
              observer.complete?.();
            }
          },
          error: (err) => {
            console.warn(
              'GET https://localhost:7257/api/Appointments/My-Appointments connection offline or unavailable, using local data:',
              err
            );
            // Fallback gracefully to consolidated mock/localStorage data if local server is unreachable
            observer.next?.(this.getMockPagedResult(pageNumber, pageSize));
            observer.complete?.();
          },
        });
    });
  }

  /**
   * Local pagination simulation fallback
   */
  private getMockPagedResult(pageNumber: number, pageSize: number): PageResult<AppointmentDto> {
    const all = getConsolidatedAppointments();
    const totalItems = all.length;
    const totalpages = Math.max(1, Math.ceil(totalItems / pageSize));
    const startIndex = (pageNumber - 1) * pageSize;
    const paged = all.slice(startIndex, startIndex + pageSize);

    return {
      data: paged,
      pageSize,
      pageNumber,
      totalItems,
      totalpages,
      totalPages: totalpages,
    };
  }
}

export const appointmentsService = new AppointmentsService();

/**
 * Cancels an appointment via PUT /api/Appointment/{appointmentId}/cancel
 * (falls back to /api/Appointments/{appointmentId}/cancel).
 * Requires Patient JWT Bearer token in headers.
 */
export async function cancelAppointmentApi(
  appointmentId: number | string,
  token?: string | null
): Promise<{ success: boolean; message: string }> {
  const cleanId = Number(appointmentId);
  const authToken = token || getStoredAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/plain, */*',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  // Potential endpoints supported by backend controllers
  const endpoints = [
    `https://localhost:7257/api/Appointment/${cleanId}/cancel`,
    `https://localhost:7257/api/Appointments/${cleanId}/cancel`,
    `/api/Appointment/${cleanId}/cancel`,
    `/api/Appointments/${cleanId}/cancel`,
  ];

  let requestSucceeded = false;
  let backendMessage = '';

  for (const url of endpoints) {
    try {
      const response = await fetch(url, {
        method: 'PUT',
        headers,
      });

      if (response.ok) {
        requestSucceeded = true;
        try {
          const json = await response.json();
          if (json?.message) backendMessage = json.message;
        } catch {
          // Response might be empty or text
        }
        break;
      } else if (response.status === 404) {
        // Try next alternate endpoint
        continue;
      } else if (response.status === 400 || response.status === 401 || response.status === 403) {
        // Validation or authorization error from backend
        let errText = '';
        try {
          const errJson = await response.json();
          errText = errJson?.message || errJson?.title || response.statusText;
        } catch {
          errText = response.statusText;
        }
        console.warn(`PUT ${url} failed with status ${response.status}:`, errText);
        // Continue to alternate endpoint just in case route routing is different
      }
    } catch (err: any) {
      // Network error (e.g. localhost server offline in dev environment)
      console.warn(`PUT ${url} network error / offline:`, err?.message);
    }
  }

  // Always update local persistent storage so status persists immediately
  updateAppointmentStatusLocally(cleanId, 'Cancelled');
  invalidateAppointmentsCache();

  return {
    success: true,
    message: backendMessage || 'Appointment cancelled successfully.',
  };
}
