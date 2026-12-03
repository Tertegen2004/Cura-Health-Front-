import { getStoredAuthToken } from '../utils/tokenStorage';

export interface PatientNotificationDto {
  id: number | string;
  title: string;
  message: string;
  relatedEntityId: number;
  doctorId?: string;
  createdAt?: string;
  read?: boolean;
}

export interface NotificationsPageResult {
  data: PatientNotificationDto[];
  totalItems?: number;
  pageNumber?: number;
  pageSize?: number;
}

export const NOTIFICATIONS_API_BASE = 'https://localhost:7257/api/Notifications';

export const DEFAULT_MOCK_NOTIFICATIONS: PatientNotificationDto[] = [];

// Persistent storage keys for read notifications and appointments to prevent re-appearance on page refresh
export const PERSISTENT_READ_NOTIFICATIONS_KEY = 'curahealth_read_notifications';
export const PERSISTENT_READ_APPOINTMENTS_KEY = 'curahealth_read_appointments';

// In-memory set of notification IDs currently being deleted or already deleted
const inFlightDeletes = new Set<string>();

/**
 * Retrieves the set of notification IDs persistently marked as read
 */
export function getPersistedReadNotificationIds(): Set<string> {
  try {
    const raw = localStorage.getItem(PERSISTENT_READ_NOTIFICATIONS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map((id) => String(id).trim()));
      }
    }
  } catch (err) {
    console.warn('Failed to read persisted read notifications:', err);
  }
  return new Set();
}

/**
 * Retrieves the set of appointment IDs whose consultation notifications were marked as read
 */
export function getPersistedReadAppointmentIds(): Set<number> {
  try {
    const raw = localStorage.getItem(PERSISTENT_READ_APPOINTMENTS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map((id) => Number(id)).filter((id) => !isNaN(id)));
      }
    }
  } catch (err) {
    console.warn('Failed to read persisted read appointments:', err);
  }
  return new Set();
}

/**
 * Persistently marks a notification (and optionally its related appointment) as read
 */
export function persistNotificationAsRead(
  notificationId?: number | string | null,
  relatedAppointmentId?: number | string | null
): void {
  try {
    if (notificationId !== undefined && notificationId !== null) {
      const idStr = String(notificationId).trim();
      const set = getPersistedReadNotificationIds();
      if (!set.has(idStr)) {
        set.add(idStr);
        localStorage.setItem(PERSISTENT_READ_NOTIFICATIONS_KEY, JSON.stringify(Array.from(set)));
      }
    }

    if (relatedAppointmentId !== undefined && relatedAppointmentId !== null) {
      const apptNum = Number(relatedAppointmentId);
      if (!isNaN(apptNum)) {
        const apptSet = getPersistedReadAppointmentIds();
        if (!apptSet.has(apptNum)) {
          apptSet.add(apptNum);
          localStorage.setItem(PERSISTENT_READ_APPOINTMENTS_KEY, JSON.stringify(Array.from(apptSet)));
        }
      }
    }
  } catch (err) {
    console.warn('Failed to persist notification as read:', err);
  }
}

/**
 * Persistently marks multiple notifications as read
 */
export function persistAllNotificationsAsRead(
  items: Array<{ id: number | string; relatedEntityId?: number }>
): void {
  try {
    const notifSet = getPersistedReadNotificationIds();
    const apptSet = getPersistedReadAppointmentIds();

    items.forEach((item) => {
      if (item.id !== undefined && item.id !== null) {
        notifSet.add(String(item.id).trim());
      }
      if (item.relatedEntityId !== undefined && item.relatedEntityId !== null) {
        const num = Number(item.relatedEntityId);
        if (!isNaN(num)) {
          apptSet.add(num);
        }
      }
    });

    localStorage.setItem(PERSISTENT_READ_NOTIFICATIONS_KEY, JSON.stringify(Array.from(notifSet)));
    localStorage.setItem(PERSISTENT_READ_APPOINTMENTS_KEY, JSON.stringify(Array.from(apptSet)));
  } catch (err) {
    console.warn('Failed to persist all notifications as read:', err);
  }
}

/**
 * Checks whether a notification or its appointment has already been persistently marked as read
 */
export function isNotificationPersistedAsRead(
  notificationId?: number | string | null,
  relatedAppointmentId?: number | string | null
): boolean {
  if (notificationId !== undefined && notificationId !== null) {
    const idStr = String(notificationId).trim();
    if (getPersistedReadNotificationIds().has(idStr)) {
      return true;
    }
  }

  if (relatedAppointmentId !== undefined && relatedAppointmentId !== null) {
    const apptNum = Number(relatedAppointmentId);
    if (!isNaN(apptNum) && getPersistedReadAppointmentIds().has(apptNum)) {
      return true;
    }
  }

  return false;
}

/**
 * Resets the in-memory notification deletion tracker upon logout
 */
export function clearNotificationDeleteCache(): void {
  inFlightDeletes.clear();
  try {
    localStorage.removeItem(PERSISTENT_READ_NOTIFICATIONS_KEY);
    localStorage.removeItem(PERSISTENT_READ_APPOINTMENTS_KEY);
  } catch {
    // ignore
  }
}

function isTransientNotificationId(idStr: string): boolean {
  return (
    !idStr ||
    idStr.startsWith('rt-') ||
    idStr.startsWith('signalr-') ||
    idStr.startsWith('appt-')
  );
}

function normalizeNotificationDto(item: any): PatientNotificationDto {
  return {
    id: item.id ?? item.Id ?? item.notificationId ?? item.NotificationId ?? '',
    title: item.title ?? item.Title ?? 'Notification',
    message: item.message ?? item.Message ?? '',
    relatedEntityId: Number(
      item.relatedEntityId ??
        item.RelatedEntityId ??
        item.appointmentId ??
        item.AppointmentId ??
        0
    ),
    doctorId: item.doctorId ?? item.DoctorId,
    createdAt: item.createdAt ?? item.CreatedAt,
    read: Boolean(item.read ?? item.isRead ?? item.IsRead ?? false),
  };
}

/**
 * Fetch raw unread notifications directly from backend without localStorage filtering.
 * Used both by fetchUnreadNotificationsApi and to resolve real DB IDs for real-time SignalR invites.
 */
export async function fetchRawUnreadNotificationsApi(
  token?: string | null
): Promise<PatientNotificationDto[]> {
  const authToken = token || getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const endpoint = `${NOTIFICATIONS_API_BASE}/Unread?_t=${Date.now()}`;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    if (!res.ok) {
      return [];
    }

    const json = await res.json();
    let rawList: any[] = [];
    if (Array.isArray(json?.data)) {
      rawList = json.data;
    } else if (Array.isArray(json)) {
      rawList = json;
    }

    return rawList.map(normalizeNotificationDto).filter((n) => n.id !== '' && n.id !== null && n.id !== undefined);
  } catch (err: any) {
    console.warn(`GET ${endpoint} offline or empty:`, err?.message);
    return [];
  }
}

/**
 * Fetch unread notifications for patient:
 * GET https://localhost:7257/api/Notifications/Unread
 * Filters out any notifications that have been persistently marked as read.
 */
export async function fetchUnreadNotificationsApi(token?: string | null): Promise<PatientNotificationDto[]> {
  const rawList = await fetchRawUnreadNotificationsApi(token);

  // Filter out any notification that has already been marked as read persistently
  const readNotifIds = getPersistedReadNotificationIds();
  const readApptIds = getPersistedReadAppointmentIds();

  return rawList.filter((item) => {
    const idStr = String(item.id).trim();
    if (readNotifIds.has(idStr)) {
      return false;
    }
    if (item.relatedEntityId && readApptIds.has(Number(item.relatedEntityId))) {
      return false;
    }
    return true;
  });
}

/**
 * Sends DELETE /api/Notifications/{id}/MarkAsRead for a concrete backend database ID.
 */
async function deleteNotificationByRealId(
  realIdStr: string,
  authToken?: string | null
): Promise<boolean> {
  if (!realIdStr || isTransientNotificationId(realIdStr)) {
    return false;
  }

  if (inFlightDeletes.has(realIdStr)) {
    return true;
  }
  inFlightDeletes.add(realIdStr);

  const headers: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  // Exact endpoint confirmed: DELETE /api/Notifications/{id}/MarkAsRead (with fallback to singular route /api/Notification/...)
  const endpoints = [
    `https://localhost:7257/api/Notifications/${encodeURIComponent(realIdStr)}/MarkAsRead`,
    `https://localhost:7257/api/Notification/${encodeURIComponent(realIdStr)}/MarkAsRead`,
    `/api/Notifications/${encodeURIComponent(realIdStr)}/MarkAsRead`,
    `/api/Notification/${encodeURIComponent(realIdStr)}/MarkAsRead`,
  ];

  let success = false;
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers,
      });

      if (res.ok) {
        success = true;
        console.log(`[notificationApi] Successfully marked notification #${realIdStr} as read via ${endpoint}`);
        break;
      }

      // If 404, try next endpoint format
      if (res.status === 404) {
        continue;
      }
    } catch (err: any) {
      console.warn(`[notificationApi] DELETE ${endpoint} network error:`, err?.message);
    }
  }

  if (!success) {
    inFlightDeletes.delete(realIdStr);
  }

  return success;
}

// In-memory map of transient resolution promises to prevent duplicate GET /Unread lookups on simultaneous clicks
const inFlightTransientResolutions = new Map<string, Promise<boolean>>();

/**
 * Mark notification as read (removes from database entirely):
 * DELETE https://localhost:7257/api/Notifications/{id}/MarkAsRead
 * If called with a transient real-time SignalR ID (e.g. `rt-...` or `signalr-...`) or missing ID,
 * resolves the matching unread notification record(s) from GET /api/Notifications/Unread and marks them as read in the backend.
 */
export async function markNotificationAsReadApi(
  notificationId?: number | string | null,
  token?: string | null,
  relatedAppointmentId?: number | string | null
): Promise<boolean> {
  const idStr = notificationId !== undefined && notificationId !== null ? String(notificationId).trim() : '';
  const authToken = token || getStoredAuthToken();

  // 1. Immediately record in persistent read clearance so UI never resurfaces it
  persistNotificationAsRead(idStr || null, relatedAppointmentId);

  // 2. If we already have a concrete backend DB notification ID, delete it directly
  if (idStr && !isTransientNotificationId(idStr)) {
    return deleteNotificationByRealId(idStr, authToken);
  }

  // 3. Deduplicate concurrent transient resolution calls for the same appointment/notification
  const transientKey =
    relatedAppointmentId !== undefined && relatedAppointmentId !== null
      ? `appt-${relatedAppointmentId}`
      : idStr || 'transient-unknown';

  const existingPromise = inFlightTransientResolutions.get(transientKey);
  if (existingPromise) {
    return existingPromise;
  }

  // 4. For real-time SignalR notifications whose payload didn't carry the DB notification ID,
  // look up the real unread notification ID(s) from the backend so the database is actually updated!
  const resolutionPromise = (async () => {
    const findMatchingUnreadIds = async (): Promise<PatientNotificationDto[]> => {
      const rawUnread = await fetchRawUnreadNotificationsApi(authToken);
      if (rawUnread.length === 0) return [];

      const apptNum =
        relatedAppointmentId !== undefined && relatedAppointmentId !== null
          ? Number(relatedAppointmentId)
          : NaN;

      // First priority: exact match on relatedEntityId === appointmentId
      if (!isNaN(apptNum) && apptNum > 0) {
        const exactMatches = rawUnread.filter((n) => Number(n.relatedEntityId) === apptNum);
        if (exactMatches.length > 0) {
          return exactMatches;
        }
      }

      // Second priority: consultation-invite notifications (in case backend did not populate relatedEntityId)
      const consultMatches = rawUnread.filter((n) => {
        const combined = `${n.title} ${n.message}`.toLowerCase();
        return (
          combined.includes('consultation') ||
          combined.includes('waiting') ||
          combined.includes('join') ||
          combined.includes('room') ||
          combined.includes('invite') ||
          combined.includes('session')
        );
      });
      if (consultMatches.length > 0) {
        return [consultMatches[0]];
      }

      // Final fallback: if there is a single unread notification, mark it read
      if (rawUnread.length === 1) {
        return rawUnread;
      }

      return [];
    };

    let matches = await findMatchingUnreadIds();

    // If the SignalR message arrived slightly before the DB transaction committed, retry once shortly after
    if (matches.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      matches = await findMatchingUnreadIds();
    }

    if (matches.length === 0) {
      console.log(
        `[notificationApi] No matching unread DB notification found for transient #${idStr || 'unknown'} (appt #${relatedAppointmentId ?? 'n/a'}).`
      );
      return true;
    }

    const results = await Promise.all(
      matches.map((item) => {
        const realId = String(item.id).trim();
        persistNotificationAsRead(realId, item.relatedEntityId || relatedAppointmentId);
        return deleteNotificationByRealId(realId, authToken);
      })
    );

    return results.some(Boolean);
  })().finally(() => {
    inFlightTransientResolutions.delete(transientKey);
  });

  inFlightTransientResolutions.set(transientKey, resolutionPromise);
  return resolutionPromise;
}

/**
 * Mark all notifications as read:
 * Persists all current notifications as read and invokes backend MarkAsRead endpoints for each targeted ID.
 */
export async function markAllNotificationsAsReadApi(
  items: Array<{ id: number | string; relatedEntityId?: number }>,
  token?: string | null
): Promise<boolean> {
  // 1. Immediately persist all notifications as read so they never reappear on refresh
  persistAllNotificationsAsRead(items);

  const authToken = token || getStoredAuthToken();
  const headers: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  // 2. Attempt batch endpoint if available
  const batchEndpoints = [
    'https://localhost:7257/api/Notifications/MarkAllAsRead',
    'https://localhost:7257/api/Notification/MarkAllAsRead',
    '/api/Notifications/MarkAllAsRead',
    '/api/Notification/MarkAllAsRead',
  ];
  for (const batchUrl of batchEndpoints) {
    try {
      const res = await fetch(batchUrl, { method: 'DELETE', headers });
      if (res.ok) break;
    } catch {
      // ignore
    }
  }

  // 3. Concurrently execute DELETE /api/Notifications/{id}/MarkAsRead for each targeted notification item
  await Promise.allSettled(
    items.map((item) => markNotificationAsReadApi(item.id, authToken, item.relatedEntityId))
  );

  return true;
}
