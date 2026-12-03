import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, CheckCheck, Sparkles, MessageSquare, AlertCircle, X } from 'lucide-react';
import {
  PatientNotificationDto,
  fetchUnreadNotificationsApi,
  fetchRawUnreadNotificationsApi,
  markNotificationAsReadApi,
  markAllNotificationsAsReadApi,
  persistNotificationAsRead,
  isNotificationPersistedAsRead,
  clearNotificationDeleteCache,
  NOTIFICATIONS_API_BASE,
} from '../../services/notificationApi';
import { signalRService } from '../../services/signalRService';
import { getStoredAuthToken } from '../../utils/tokenStorage';

export interface PatientNotificationItem {
  id: number | string;
  title: string;
  message: string;
  relatedEntityId?: number;
  doctorId?: string;
  doctorName?: string;
  createdAt?: string;
  read?: boolean;
}

function extractDoctorNameFromNotificationText(text?: string): string | undefined {
  if (!text) return undefined;
  const match = text.match(/Dr\.?\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  return match?.[1]?.trim();
}

const GUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

function sanitizeNotificationText(text?: string): string {
  if (!text) return '';
  return text.replace(GUID_REGEX, '').replace(/\s{2,}/g, ' ').trim();
}

function formatNotificationTimestamp(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Keep already human-friendly labels (e.g. "Just now", "Recent", "5m ago")
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed;
  }

  // Normalize high-precision .NET fractional seconds (e.g. .0860229 -> .086) for cross-browser Date parsing
  const normalized = trimmed.replace(/(\.\d{3})\d+/, '$1');
  const parsed = new Date(normalized);
  if (isNaN(parsed.getTime())) {
    return 'Recent';
  }

  const now = new Date();
  const diffMs = now.getTime() - parsed.getTime();

  // Relative formatting for very recent notifications (within the past hour)
  if (diffMs >= -60_000 && diffMs < 60 * 60 * 1000) {
    const mins = Math.floor(Math.max(0, diffMs) / 60_000);
    if (mins < 1) return 'Just now';
    return `${mins}m ago`;
  }

  const isSameDay =
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate();

  if (isSameDay) {
    return parsed.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  }

  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

interface PatientNotificationBellProps {
  authToken?: string | null;
  onOpenConsultationChat?: (
    doctorId: string,
    appointmentId: number,
    notificationId?: number | string,
    doctorName?: string
  ) => void;
  onRealTimeNotificationReceived?: (notification: PatientNotificationItem) => void;
}

export const PatientNotificationBell: React.FC<PatientNotificationBellProps> = ({
  authToken,
  onOpenConsultationChat,
  onRealTimeNotificationReceived,
}) => {
  // 1. State Requirements
  const [notifications, setNotifications] = useState<PatientNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  // Disabled notification IDs to prevent double-clicks that trigger multiple DELETE requests
  const [disabledNotificationIds, setDisabledNotificationIds] = useState<Set<string | number>>(new Set());
  const inFlightClicksRef = useRef<Set<string | number>>(new Set());

  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Sync unreadCount with notifications array
  useEffect(() => {
    setUnreadCount(notifications.length);
  }, [notifications]);

  // Click outside listener to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Start SignalR Connection on mount
  useEffect(() => {
    // Retrieve the JWT token from localStorage (key 'token' or app auth storage)
    const token =
      localStorage.getItem('token') ||
      localStorage.getItem('accessToken') ||
      getStoredAuthToken() ||
      authToken;

    // If the token exists, call signalRService.startConnection(token)
    if (token) {
      signalRService
        .startConnection(token)
        .then(() => {
          console.log('Connected to SignalR');
        })
        .catch((err) => {
          console.warn('SignalR connection error:', err?.message || err);
        });
    } else {
      console.warn('[PatientNotificationBell] No JWT token found in localStorage for SignalR connection');
    }
  }, []);

  const onRealTimeNotificationReceivedRef = useRef(onRealTimeNotificationReceived);
  useEffect(() => {
    onRealTimeNotificationReceivedRef.current = onRealTimeNotificationReceived;
  }, [onRealTimeNotificationReceived]);

  // 2. Fetch fresh unread notifications directly from backend API: GET /api/Notifications/Unread
  const loadUnreadNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchUnreadNotificationsApi(authToken);
      const mapped: PatientNotificationItem[] = data.map((item) => ({
        id: item.id,
        title: item.title,
        message: item.message,
        relatedEntityId: item.relatedEntityId,
        doctorId: item.doctorId || 'doctor-1',
        doctorName:
          (item as any).doctorName ||
          extractDoctorNameFromNotificationText(item.message) ||
          extractDoctorNameFromNotificationText(item.title),
        createdAt: item.createdAt || 'Recent',
        read: false,
      }));
      setNotifications(mapped);
    } catch (err) {
      console.warn('[PatientNotificationBell] Failed to fetch unread notifications:', err);
      // Strictly reset state to empty on error or empty DB, never fallback to stale persistent storage
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  }, [authToken]);

  // Initialization (onMount) & SignalR Subscription
  useEffect(() => {
    loadUnreadNotifications();

    // b. Subscribe to SignalR "ReceiveNotification" event:
    // Receives (message: string, doctorId: string, appointmentId: number, notificationId?: number|string) or object
    const handleReceiveNotif = (...args: any[]) => {
      console.log('[PatientNotificationBell] Real-time ReceiveNotification arrived:', args);

      let msgText = 'Your doctor is waiting in the consultation room.';
      let docId = 'doctor-1';
      let apptId = 101;
      let docName: string | undefined;
      let realNotifId: string | number | undefined;

      if (typeof args[0] === 'string') {
        msgText = args[0];
        if (args[1]) docId = String(args[1]);
        if (args[2]) apptId = typeof args[2] === 'number' ? args[2] : parseInt(args[2], 10) || 101;
        if (args[3] !== undefined && args[3] !== null && String(args[3]).trim() !== '') {
          realNotifId = args[3];
        }
        docName = extractDoctorNameFromNotificationText(msgText);
      } else if (typeof args[0] === 'object' && args[0] !== null) {
        msgText = args[0].message || args[0].Message || args[0].title || args[0].Title || msgText;
        docId = args[0].doctorId || args[0].DoctorId || docId;
        apptId =
          args[0].appointmentId ||
          args[0].AppointmentId ||
          args[0].relatedEntityId ||
          args[0].RelatedEntityId ||
          apptId;
        realNotifId =
          args[0].id ?? args[0].Id ?? args[0].notificationId ?? args[0].NotificationId;
        docName =
          args[0].doctorName ||
          args[0].DoctorName ||
          extractDoctorNameFromNotificationText(msgText);
      }

      if (isNotificationPersistedAsRead(realNotifId, apptId)) {
        console.log(`[PatientNotificationBell] Skipping already-read notification for appt #${apptId}.`);
        return;
      }

      const transientId = `rt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      const effectiveId = realNotifId !== undefined && realNotifId !== null ? realNotifId : transientId;

      const newNotifItem: PatientNotificationItem = {
        id: effectiveId,
        title: 'Doctor Consultation Invite',
        message: msgText,
        relatedEntityId: apptId,
        doctorId: docId,
        doctorName: docName,
        createdAt: 'Just now',
        read: false,
      };

      // Deduplicate and prepend to notifications list
      setNotifications((prev) => {
        const filtered = prev.filter(
          (item) =>
            String(item.id) !== String(effectiveId) &&
            !(apptId && Number(item.relatedEntityId) === Number(apptId))
        );
        return [newNotifItem, ...filtered];
      });

      // Trigger optional callback for external toast / sound
      if (onRealTimeNotificationReceivedRef.current) {
        onRealTimeNotificationReceivedRef.current(newNotifItem);
      }

      // If SignalR didn't include the real backend DB notification ID, hydrate it quietly in the background
      if (realNotifId === undefined || realNotifId === null) {
        fetchRawUnreadNotificationsApi(authToken)
          .then((unreadList) => {
            if (isNotificationPersistedAsRead(transientId, apptId)) {
              return;
            }
            const matched =
              unreadList.find((u) => Number(u.relatedEntityId) === Number(apptId)) ||
              unreadList.find((u) =>
                `${u.title} ${u.message}`.toLowerCase().includes('consultation')
              );
            if (matched?.id !== undefined && matched?.id !== null) {
              const hydratedId = matched.id;
              setNotifications((prev) =>
                prev.map((item) =>
                  String(item.id) === String(transientId)
                    ? { ...item, id: hydratedId, relatedEntityId: matched.relatedEntityId || item.relatedEntityId }
                    : item
                )
              );
              window.dispatchEvent(
                new CustomEvent('notification-id-hydrated', {
                  detail: {
                    transientId,
                    realId: hydratedId,
                    appointmentId: apptId,
                  },
                })
              );
            }
          })
          .catch(() => {
            // Non-critical background hydration
          });
      }
    };

    // Also listen to ReceiveEndConsultation to clean up active consultation invites from unread bell
    const handleReceiveEnd = (statusOrPayload: any) => {
      const apptId =
        typeof statusOrPayload === 'object' && statusOrPayload?.appointmentId
          ? Number(statusOrPayload.appointmentId)
          : null;
      if (apptId) {
        setNotifications((prev) => prev.filter((item) => item.relatedEntityId !== apptId));
      }
    };

    signalRService.on('ReceiveNotification', handleReceiveNotif);
    signalRService.on('ReceiveEndConsultation', handleReceiveEnd);

    return () => {
      signalRService.off('ReceiveNotification', handleReceiveNotif);
      signalRService.off('ReceiveEndConsultation', handleReceiveEnd);
    };
  }, [authToken]);

  // Listen for clear-notification events dispatched when user joins or dismisses from consultation invite popup
  useEffect(() => {
    const handleClearEvent = (event: Event) => {
      const customEvent = event as CustomEvent<{ id?: string | number; appointmentId?: string | number }>;
      const idToClear = customEvent.detail?.id;
      const apptIdToClear = customEvent.detail?.appointmentId;
      if (idToClear !== undefined && idToClear !== null) {
        setNotifications((prev) => {
          const next = prev.filter((item) => {
            if (String(item.id) === String(idToClear)) return false;
            if (
              apptIdToClear !== undefined &&
              apptIdToClear !== null &&
              Number(item.relatedEntityId) === Number(apptIdToClear)
            ) {
              return false;
            }
            return true;
          });
          setUnreadCount(next.length);
          return next;
        });
      }
    };

    const handleClearByApptEvent = (event: Event) => {
      const customEvent = event as CustomEvent<{
        appointmentId?: string | number;
        doctorId?: string;
        id?: string | number;
      }>;
      const apptId = customEvent.detail?.appointmentId;
      const docId = customEvent.detail?.doctorId;
      const notifId = customEvent.detail?.id;

      setNotifications((prev) => {
        const next = prev.filter((item) => {
          if (notifId !== undefined && notifId !== null && String(item.id) === String(notifId)) {
            return false;
          }
          if (
            apptId !== undefined &&
            apptId !== null &&
            Number(item.relatedEntityId) === Number(apptId)
          ) {
            return false;
          }
          if (
            docId &&
            item.doctorId &&
            String(item.doctorId) === String(docId) &&
            `${item.title} ${item.message}`.toLowerCase().includes('consultation')
          ) {
            return false;
          }
          return true;
        });
        setUnreadCount(next.length);
        return next;
      });
    };

    const handleClearAll = () => {
      setNotifications([]);
      setUnreadCount(0);
    };

    window.addEventListener('clear-notification', handleClearEvent);
    window.addEventListener('clear-notification-by-appointment', handleClearByApptEvent);
    window.addEventListener('clear-all-notifications', handleClearAll);

    // Listen for auth-logout to immediately reset notifications state and badge
    const handleAuthLogout = () => {
      setNotifications([]);
      setUnreadCount(0);
      setIsOpen(false);
      setDisabledNotificationIds(new Set());
      inFlightClicksRef.current.clear();
      clearNotificationDeleteCache();
    };
    window.addEventListener('auth-logout', handleAuthLogout);

    const handleAuthLogin = () => {
      setDisabledNotificationIds(new Set());
      inFlightClicksRef.current.clear();
      clearNotificationDeleteCache();
      loadUnreadNotifications();
    };
    window.addEventListener('auth-login', handleAuthLogin);

    return () => {
      window.removeEventListener('clear-notification', handleClearEvent);
      window.removeEventListener('clear-notification-by-appointment', handleClearByApptEvent);
      window.removeEventListener('clear-all-notifications', handleClearAll);
      window.removeEventListener('auth-logout', handleAuthLogout);
      window.removeEventListener('auth-login', handleAuthLogin);
    };
  }, []);

  // 3. Actions
  const toggleDropdown = () => {
    setIsOpen((prev) => !prev);
  };

  /**
   * Dismiss individual notification:
   * 1. Immediately removes notification from local state and decrements unread count
   * 2. Calls DELETE /api/Notifications/{id}/MarkAsRead
   */
  const dismissNotification = async (notification: PatientNotificationItem) => {
    const notifId = notification.id;

    // Immediately remove from local state array and decrement badge count
    setNotifications((prev) => prev.filter((item) => item.id !== notifId));
    setUnreadCount((prev) => Math.max(0, prev - 1));

    // Dispatch clear event so any other components or views update instantly
    window.dispatchEvent(
      new CustomEvent('clear-notification', {
        detail: { id: notifId, appointmentId: notification.relatedEntityId },
      })
    );

    // Persist clearance and invoke DELETE /api/Notifications/{id}/MarkAsRead
    persistNotificationAsRead(notifId, notification.relatedEntityId);
    try {
      await markNotificationAsReadApi(
        notifId,
        authToken || getStoredAuthToken(),
        notification.relatedEntityId
      );
    } catch (err: any) {
      console.warn(`[PatientNotificationBell] Error dismissing notification #${notifId}:`, err?.message || err);
    }
  };

  /**
   * Join action:
   * 1. Immediately removes notification from local state array and decrements unread badge count
   * 2. Opens consultation room immediately (non-blocking)
   * 3. Fires DELETE /api/Notifications/{notification.id}/MarkAsRead cleanly in background
   */
  const onNotificationClick = async (notification: PatientNotificationItem) => {
    const notifId = notification.id;

    // Guard to prevent accidental double-clicks sending multiple requests
    if (inFlightClicksRef.current.has(notifId) || disabledNotificationIds.has(notifId)) {
      console.log(`[PatientNotificationBell] Click action temporarily disabled for notification #${notifId}; ignoring duplicate.`);
      return;
    }

    inFlightClicksRef.current.add(notifId);
    setDisabledNotificationIds((prev) => new Set(prev).add(notifId));

    const appointmentId = Number(notification.relatedEntityId || 101);
    const doctorId = String(notification.doctorId || 'doctor-1');

    persistNotificationAsRead(notifId, appointmentId);

    // 1. Immediately update local UI state (remove notification from list and decrement bell badge count)
    setNotifications((prev) => {
      const next = prev.filter((item) => String(item.id) !== String(notifId));
      setUnreadCount(next.length);
      return next;
    });

    // Close dropdown immediately
    setIsOpen(false);

    // Dispatch clear event to notify other UI components (e.g. consultation invite toast)
    window.dispatchEvent(
      new CustomEvent('clear-notification', { detail: { id: notifId, appointmentId } })
    );

    // 2. Navigate/open consultation room immediately without blocking on the mark-as-read API call
    if (onOpenConsultationChat) {
      onOpenConsultationChat(doctorId, appointmentId, notifId, notification.doctorName);
    }

    // 3. Fire DELETE /api/Notifications/{notification.id}/MarkAsRead cleanly in try/catch
    void (async () => {
      try {
        await markNotificationAsReadApi(
          notifId,
          authToken || getStoredAuthToken(),
          appointmentId
        );
        console.log(`[PatientNotificationBell] Successfully deleted notification #${notifId} from backend.`);
      } catch (err: any) {
        console.warn(`[PatientNotificationBell] MarkAsRead DELETE error for #${notifId}:`, err?.message || err);
      } finally {
        inFlightClicksRef.current.delete(notifId);
        setDisabledNotificationIds((prev) => {
          const next = new Set(prev);
          next.delete(notifId);
          return next;
        });
      }
    })();

    signalRService.invoke('PatientJoined', doctorId, appointmentId).catch((err) => {
      console.warn('[PatientNotificationBell] PatientJoined invoke deferred/offline:', err);
    });
  };

  /**
   * Mark all read:
   * 1. Immediately removes all notifications from local state and resets badge count to 0
   * 2. Calls DELETE /api/Notifications/{id}/MarkAsRead for all targeted notification IDs
   */
  const markAllAsRead = async () => {
    const items = [...notifications];
    setNotifications([]);
    setUnreadCount(0);
    window.dispatchEvent(new CustomEvent('clear-all-notifications'));
    await markAllNotificationsAsReadApi(items, authToken || getStoredAuthToken());
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Icon with Red Badge */}
      <button
        type="button"
        onClick={toggleDropdown}
        className="relative p-2.5 rounded-2xl text-slate-500 hover:text-sky-600 hover:bg-sky-50 transition-colors border border-slate-200/60 cursor-pointer focus:outline-none"
        aria-label="View notifications"
        aria-expanded={isOpen}
      >
        {/* Clean SVG Bell Icon */}
        <Bell className="w-4 h-4" />

        {/* Red badge at top-right corner with count and animate-pulse */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse shadow-sm shadow-red-500/50">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu (absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-100 z-50) */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-100 z-50 overflow-hidden animate-in fade-in zoom-in-95">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50/60">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-gray-800">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11px] font-semibold text-sky-600 hover:text-sky-800 transition-colors cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* List Items / Empty State */}
          <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 p-1">
            {unreadCount === 0 ? (
              /* Empty State */
              <div className="py-8 px-4 text-center">
                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2 text-gray-400">
                  <CheckCheck className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-gray-700">No new notifications</p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  You are all caught up!
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isDisabled = disabledNotificationIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    aria-disabled={isDisabled}
                    onClick={() => {
                      if (!isDisabled) {
                        onNotificationClick(item);
                      }
                    }}
                    className={`p-3 rounded-lg transition-colors flex flex-col gap-1 text-left group ${
                      isDisabled
                        ? 'opacity-50 pointer-events-none cursor-not-allowed bg-gray-50'
                        : 'cursor-pointer hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-gray-900 group-hover:text-blue-600 transition-colors truncate">
                        {sanitizeNotificationText(item.title) || 'Notification'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.createdAt && (
                          <span className="text-[10px] text-gray-400 whitespace-nowrap">
                            {formatNotificationTimestamp(item.createdAt)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dismissNotification(item);
                          }}
                          className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 transition-colors cursor-pointer"
                          title="Dismiss notification"
                          aria-label="Dismiss notification"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-gray-600 leading-snug line-clamp-2">
                      {sanitizeNotificationText(item.message)}
                    </p>

                    <div className="flex items-center justify-between pt-1 mt-0.5">
                      <span className="text-[10px] text-blue-600 font-medium group-hover:underline">
                        Click to enter consultation room
                      </span>
                      <button
                        type="button"
                        disabled={isDisabled}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isDisabled) {
                            onNotificationClick(item);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors shadow-xs ${
                          isDisabled
                            ? 'opacity-50 cursor-not-allowed bg-gray-400 text-white'
                            : 'cursor-pointer bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        <span>Join</span>
                        <span>→</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
