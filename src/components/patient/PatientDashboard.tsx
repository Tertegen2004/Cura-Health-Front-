import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Menu,
  Bell,
  Search,
  CalendarCheck,
  User,
  HeartPulse,
  LogOut,
  RefreshCw,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
  Video,
  Stethoscope,
  FileText,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PatientSidebar } from './PatientSidebar';
import { FindDoctorsSection } from './FindDoctorsSection';
import { MyAppointmentsSection } from './MyAppointmentsSection';
import { MedicalRecordsSection } from './MedicalRecordsSection';
import { PatientProfileSection } from './PatientProfileSection';
import { PatientChatModal } from './PatientChatModal';
import { PatientNotificationBell } from './PatientNotificationBell';
import { FloatingMedicalChatbot } from '../FloatingMedicalChatbot';
import { DoctorItem } from '../../types/patientDashboard';
import { fetchDoctorsApi } from '../../services/patientApi';
import { getStoredAuthToken, getStoredUserEmail, getStoredUserName, logout } from '../../utils/tokenStorage';
import { signalRService, SignalRConnectionStatus } from '../../services/signalRService';
import {
  AppointmentDto,
  getConsolidatedAppointments,
  updateAppointmentStatusLocally,
  appointmentsService,
  invalidateAppointmentsCache,
} from '../../services/appointmentsService';
import {
  markNotificationAsReadApi,
  clearNotificationDeleteCache,
  persistNotificationAsRead,
  isNotificationPersistedAsRead,
} from '../../services/notificationApi';

interface PatientDashboardProps {
  onExitToPortal: () => void;
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({
  onExitToPortal,
}) => {
  const [activeNav, setActiveNav] = useState<'find-doctors' | 'my-appointments' | 'medical-records' | 'profile'>('find-doctors');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Doctors Directory Data State
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isFallback, setIsFallback] = useState(false);
  const [backendError, setBackendError] = useState<string | undefined>();

  // Notification State - starts empty so fresh API data is displayed without stale mock items
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; time: string; read: boolean }>>([]);

  // Consultation Invite State (from NotifyPatientToJoin / ReceiveNotification)
  interface ConsultationInvite {
    message: string;
    doctorId: string;
    appointmentId: number;
    doctorName?: string;
    clinicName?: string;
    notificationId?: number | string;
  }
  const [consultationInvite, setConsultationInvite] = useState<ConsultationInvite | null>(null);
  const [isPatientChatModalOpen, setIsPatientChatModalOpen] = useState(false);
  const [signalRStatus, setSignalRStatus] = useState<SignalRConnectionStatus>(signalRService.status);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const currentToken = getStoredAuthToken();
  const userEmail = getStoredUserEmail();
  const patientDisplayName = getStoredUserName(userEmail ? userEmail.split('@')[0] : 'User');

  const [patientAppointments, setPatientAppointments] = useState<AppointmentDto[]>(() =>
    getConsolidatedAppointments()
  );

  const patientAppointmentsRef = useRef<AppointmentDto[]>(patientAppointments);
  useEffect(() => {
    patientAppointmentsRef.current = patientAppointments;
  }, [patientAppointments]);

  const doctorsRef = useRef<DoctorItem[]>(doctors);
  useEffect(() => {
    doctorsRef.current = doctors;
  }, [doctors]);

  /**
   * Dynamically resolves the doctor's name from appointment/consultation data, doctors directory, or notification message
   */
  const resolveDoctorName = useCallback(
    (
      appointmentId?: number | string | null,
      doctorId?: string | null,
      providedName?: string | null,
      messageText?: string | null
    ): string => {
      // 1. Look up appointment by appointmentId in patientAppointments and consolidated storage
      const allAppointments = [
        ...patientAppointmentsRef.current,
        ...getConsolidatedAppointments(),
      ];
      if (appointmentId !== undefined && appointmentId !== null) {
        const matchedAppt = allAppointments.find(
          (apt) =>
            Number(apt.id) === Number(appointmentId) ||
            Number((apt as any).appointmentId) === Number(appointmentId)
        );
        if (matchedAppt?.doctorName) {
          return matchedAppt.doctorName.replace(/^dr\.?\s+/i, '').trim();
        }
      }

      // 2. Use providedName if explicitly given
      if (providedName && providedName.trim() && providedName.trim().toLowerCase() !== 'doctor') {
        return providedName.replace(/^dr\.?\s+/i, '').trim();
      }

      // 3. Look up doctor by doctorId in loaded doctors list
      if (doctorId) {
        const matchedDoc = doctorsRef.current.find(
          (d) =>
            String(d.id) === String(doctorId) ||
            String((d as any).appUserId) === String(doctorId)
        );
        if (matchedDoc?.name) {
          return matchedDoc.name.replace(/^dr\.?\s+/i, '').trim();
        }
      }

      // 4. Extract from notification message text if formatted like "Dr. <Name>"
      if (messageText) {
        const match = messageText.match(/Dr\.?\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
        if (match?.[1]) {
          return match[1].trim();
        }
      }

      return '';
    },
    []
  );

  const consultationInviteRef = useRef<ConsultationInvite | null>(null);
  useEffect(() => {
    consultationInviteRef.current = consultationInvite;
  }, [consultationInvite]);

  // Active consultation state to ensure exact doctorId and appointmentId are passed to PatientChatModal
  const [activeConsultation, setActiveConsultation] = useState<{
    doctorId: string;
    appointmentId: number;
    doctorName?: string;
  } | null>(null);

  const isPatientChatModalOpenRef = useRef<boolean>(false);
  useEffect(() => {
    isPatientChatModalOpenRef.current = isPatientChatModalOpen;
  }, [isPatientChatModalOpen]);

  const joiningActionDisabledRef = useRef<Set<string | number>>(new Set());

  /**
   * Unified Join Consultation Handler for Consultation Invite Toast/Popup and Bell Dropdown:
   * 1. Non-blocking navigation: immediately opens the consultation room with exact doctorId/appointmentId.
   * 2. Immediately updates local & bell dropdown notifications state (clears unread badge count).
   * 3. Fires backend MarkAsRead API cleanly in try/catch (resolving DB notification ID if transient).
   */
  const handleJoinConsultation = useCallback(async (customInvite?: ConsultationInvite | null) => {
    const invite = customInvite || consultationInviteRef.current;
    const appointmentId = Number(invite?.appointmentId || 101);
    const doctorId = String(invite?.doctorId || 'doctor-1');
    const doctorName = resolveDoctorName(
      appointmentId,
      doctorId,
      invite?.doctorName,
      invite?.message
    );
    const notificationId = invite?.notificationId;
    const dedupeKey = notificationId ?? `appt-${appointmentId}`;

    // Prevent accidental double-clicks from firing duplicate requests
    if (joiningActionDisabledRef.current.has(dedupeKey)) {
      console.log(`[PatientDashboard] Join click action already in progress for #${dedupeKey}; ignoring duplicate.`);
      return;
    }
    joiningActionDisabledRef.current.add(dedupeKey);

    // 1. Immediately store the active consultation so ChatModal receives the exact doctorId & appointmentId
    setActiveConsultation({
      doctorId,
      appointmentId,
      doctorName,
    });

    // 2. Immediately sync local notifications & bell dropdown state (removes unread item & decrements badge)
    if (notificationId !== undefined && notificationId !== null) {
      setNotifications((prev) =>
        prev.filter((n) => String(n.id) !== String(notificationId))
      );
      window.dispatchEvent(
        new CustomEvent('clear-notification', {
          detail: { id: notificationId, appointmentId },
        })
      );
    }
    window.dispatchEvent(
      new CustomEvent('clear-notification-by-appointment', {
        detail: { appointmentId, doctorId, id: notificationId },
      })
    );

    // Dismiss the toast/popup notification and ambient toast message immediately
    setConsultationInvite(null);
    setToastMessage(null);

    // 3. Open Consultation Room immediately without blocking on the mark-as-read API call
    setIsPatientChatModalOpen(true);

    // 4. Persist locally & mark the notification as read in the backend database (non-blocking)
    persistNotificationAsRead(notificationId, appointmentId);
    void (async () => {
      try {
        await markNotificationAsReadApi(
          notificationId ?? `appt-${appointmentId}`,
          getStoredAuthToken(),
          appointmentId
        );
      } catch (err: any) {
        console.warn(
          `[PatientDashboard] markNotificationAsReadApi error for #${notificationId ?? appointmentId}:`,
          err?.message || err
        );
      } finally {
        joiningActionDisabledRef.current.delete(dedupeKey);
      }
    })();

    // Ensure the SignalR PatientJoined event is invoked with the exact doctorId and appointmentId
    try {
      console.log(
        `[PatientDashboard] Invoking PatientJoined for doctor: ${doctorId}, appointment: ${appointmentId}`
      );
      await signalRService.invoke('PatientJoined', doctorId, appointmentId);
    } catch (err: any) {
      console.warn('[PatientDashboard] PatientJoined invoke notice:', err?.message || err);
    }
  }, [resolveDoctorName]);

  const handleDismissConsultationInvite = useCallback(() => {
    const invite = consultationInviteRef.current;
    if (invite) {
      if (invite.notificationId !== undefined && invite.notificationId !== null) {
        setNotifications((prev) =>
          prev.filter((n) => String(n.id) !== String(invite.notificationId))
        );
        window.dispatchEvent(
          new CustomEvent('clear-notification', {
            detail: { id: invite.notificationId, appointmentId: invite.appointmentId },
          })
        );
      }
      window.dispatchEvent(
        new CustomEvent('clear-notification-by-appointment', {
          detail: {
            appointmentId: invite.appointmentId,
            doctorId: invite.doctorId,
            id: invite.notificationId,
          },
        })
      );

      persistNotificationAsRead(invite.notificationId, invite.appointmentId);
      void markNotificationAsReadApi(
        invite.notificationId ?? `appt-${invite.appointmentId}`,
        getStoredAuthToken(),
        invite.appointmentId
      ).catch((err) => {
        console.warn('[PatientDashboard] Dismiss mark-as-read error:', err?.message || err);
      });
    }
    setConsultationInvite(null);
  }, []);

  const handleClosePatientChatModal = useCallback(() => {
    setIsPatientChatModalOpen(false);
    setActiveConsultation(null);
  }, []);

  // Re-fetch patient's appointments data on mount and whenever activeNav changes so Clinic Listing reads Completed immediately
  useEffect(() => {
    const sub = appointmentsService.getMyAppointments(1, 100).subscribe({
      next: (res) => {
        if (res && Array.isArray(res.data)) {
          setPatientAppointments(res.data);
          try {
            localStorage.setItem('curahealth_patient_appointments', JSON.stringify(res.data));
          } catch {
            // ignore
          }
        }
      },
      error: () => {
        setPatientAppointments(getConsolidatedAppointments());
      },
    });

    const handleApptSync = (e?: Event) => {
      const customEvent = e as CustomEvent<AppointmentDto[]>;
      if (customEvent?.detail && Array.isArray(customEvent.detail)) {
        setPatientAppointments(customEvent.detail);
      } else {
        setPatientAppointments(getConsolidatedAppointments());
      }
    };

    window.addEventListener('appointments-updated', handleApptSync);
    return () => {
      sub.unsubscribe();
      window.removeEventListener('appointments-updated', handleApptSync);
    };
  }, [activeNav]);

  // Real-time SignalR Integration
  useEffect(() => {
    // Track connection status
    const unsubStatus = signalRService.onStatusChange((newStatus) => {
      setSignalRStatus(newStatus);
    });

    // Subscribe to SignalR ReceiveNotification event:
    const handleReceiveNotification = (...args: any[]) => {
      console.log('[PatientDashboard] SignalR ReceiveNotification received:', args);
      let messageText = 'Your doctor is waiting for you in the consultation room.';
      let docId = 'doctor-1';
      let apptId = 101;
      let realNotifId: string | number | undefined;

      if (typeof args[0] === 'string') {
        messageText = args[0];
        if (args[1]) docId = String(args[1]);
        if (args[2]) apptId = typeof args[2] === 'number' ? args[2] : parseInt(args[2], 10) || 101;
        if (args[3] !== undefined && args[3] !== null && String(args[3]).trim() !== '') {
          realNotifId = args[3];
        }
      } else if (typeof args[0] === 'object' && args[0] !== null) {
        messageText = args[0].message || args[0].Message || args[0].title || args[0].Title || messageText;
        docId = args[0].doctorId || args[0].DoctorId || docId;
        apptId =
          args[0].appointmentId ||
          args[0].AppointmentId ||
          args[0].relatedEntityId ||
          args[0].RelatedEntityId ||
          apptId;
        realNotifId =
          args[0].id ?? args[0].Id ?? args[0].notificationId ?? args[0].NotificationId;
      }

      const notifId: string | number =
        realNotifId !== undefined && realNotifId !== null ? realNotifId : `signalr-notif-${Date.now()}`;

      // If already persistently marked as read, ignore and do not display
      if (isNotificationPersistedAsRead(realNotifId, apptId)) {
        console.log(`[PatientDashboard] Notification #${notifId} already marked read, skipping.`);
        return;
      }

      let explicitDocName: string | undefined;
      if (typeof args[0] === 'object' && args[0] !== null) {
        explicitDocName = args[0].doctorName || args[0].DoctorName;
      }

      const resolvedDocName = resolveDoctorName(apptId, docId, explicitDocName, messageText);

      setConsultationInvite((prev) => {
        // Preserve a concrete DB ID or bell-assigned ID if one is already set for this appointment
        const prevIdStr = prev?.notificationId !== undefined && prev?.notificationId !== null
          ? String(prev.notificationId)
          : '';
        const prevHasConcreteOrBellId =
          prev &&
          Number(prev.appointmentId) === Number(apptId) &&
          prevIdStr !== '' &&
          !prevIdStr.startsWith('signalr-');

        return {
          message: messageText,
          doctorId: docId,
          appointmentId: apptId,
          doctorName: resolvedDocName,
          notificationId:
            realNotifId !== undefined && realNotifId !== null
              ? realNotifId
              : prevHasConcreteOrBellId
              ? prev.notificationId
              : notifId,
        };
      });

      setNotifications((prev) => [
        {
          id: String(notifId),
          title: `Consultation Call: ${messageText}`,
          time: 'Just now',
          read: false,
        },
        ...prev,
      ]);

      showToast(`Doctor Consultation: ${messageText}`);
    };

    // Listen for auth-logout event to strictly reset notifications state and modal
    const handleAuthLogout = () => {
      setNotifications([]);
      setConsultationInvite(null);
      setToastMessage(null);
      setIsPatientChatModalOpen(false);
      setActiveConsultation(null);
      joiningActionDisabledRef.current.clear();
      clearNotificationDeleteCache();
    };
    window.addEventListener('auth-logout', handleAuthLogout);

    const handleClearAllNotifications = () => {
      setNotifications([]);
      setConsultationInvite(null);
    };
    window.addEventListener('clear-all-notifications', handleClearAllNotifications);

    const handleClearNotification = (event: Event) => {
      const customEvent = event as CustomEvent<{ id?: string | number; appointmentId?: string | number }>;
      const idToClear = customEvent.detail?.id;
      const apptIdToClear = customEvent.detail?.appointmentId;

      if (idToClear !== undefined && idToClear !== null) {
        setNotifications((prev) => prev.filter((n) => String(n.id) !== String(idToClear)));
      }

      setConsultationInvite((prev) => {
        if (!prev) return prev;
        if (
          (idToClear !== undefined && idToClear !== null && String(prev.notificationId) === String(idToClear)) ||
          (apptIdToClear !== undefined && apptIdToClear !== null && Number(prev.appointmentId) === Number(apptIdToClear))
        ) {
          return null;
        }
        return prev;
      });
    };
    window.addEventListener('clear-notification', handleClearNotification);

    const handleNotificationIdHydrated = (event: Event) => {
      const customEvent = event as CustomEvent<{
        transientId: string;
        realId: number | string;
        appointmentId: number;
      }>;
      const { transientId, realId, appointmentId } = customEvent.detail || {};
      if (realId === undefined || realId === null) return;

      setConsultationInvite((prev) => {
        if (!prev) return prev;
        if (
          String(prev.notificationId) === String(transientId) ||
          Number(prev.appointmentId) === Number(appointmentId)
        ) {
          return { ...prev, notificationId: realId };
        }
        return prev;
      });
    };
    window.addEventListener('notification-id-hydrated', handleNotificationIdHydrated);

    // Listen for incoming messages from Hub
    const handleReceiveMessage = (senderId: string, message: string) => {
      console.log(`[PatientDashboard] SignalR message from ${senderId}:`, message);
      setNotifications((prev) => [
        {
          id: `signalr-msg-${Date.now()}`,
          title: `Message from ${senderId}: "${message}"`,
          time: 'Just now',
          read: false,
        },
        ...prev,
      ]);

      // Only show ambient toast if chat modal is closed
      if (!isPatientChatModalOpenRef.current) {
        showToast(`Message from ${senderId}: ${message}`);
      }
    };

    // Handle ReceiveEndConsultation event
    const handleReceiveEndConsultation = (status: any) => {
      console.log('[PatientDashboard] ReceiveEndConsultation triggered with status:', status);

      setIsPatientChatModalOpen(false);
      const invite = consultationInviteRef.current;
      const targetApptId =
        typeof status === 'object' && status?.appointmentId
          ? Number(status.appointmentId)
          : invite?.appointmentId
          ? Number(invite.appointmentId)
          : null;

      if (invite || targetApptId) {
        persistNotificationAsRead(invite?.notificationId, targetApptId);
      }
      setConsultationInvite(null);
      showToast('The consultation has been ended by the doctor.');

      const parsedStatus = typeof status === 'string' ? status : (status?.status || 'Completed');

      setPatientAppointments((prev) =>
        prev.map((apt) => {
          if (!targetApptId || apt.id === targetApptId || (apt as any).appointmentId === targetApptId) {
            return {
              ...apt,
              appointmentStatus: parsedStatus,
              status: parsedStatus,
            };
          }
          return apt;
        })
      );

      updateAppointmentStatusLocally(targetApptId, parsedStatus, invite?.clinicName);
      invalidateAppointmentsCache();
    };

    signalRService.on('ReceiveNotification', handleReceiveNotification);
    signalRService.on('ReceiveMessage', handleReceiveMessage);
    signalRService.on('ReceiveEndConsultation', handleReceiveEndConsultation);

    // Retrieve the JWT token from localStorage
    const token =
      localStorage.getItem('token') ||
      localStorage.getItem('accessToken') ||
      getStoredAuthToken();

    if (token) {
      signalRService
        .startConnection(token)
        .then(() => {
          console.log('[PatientDashboard] Connected to SignalR');
        })
        .catch((err) => {
          console.warn('[PatientDashboard] SignalR connection error:', err?.message || err);
        });
    } else {
      console.warn('[PatientDashboard] No JWT token found in localStorage for SignalR connection');
    }

    return () => {
      unsubStatus();
      signalRService.off('ReceiveNotification', handleReceiveNotification);
      signalRService.off('ReceiveMessage', handleReceiveMessage);
      signalRService.off('ReceiveEndConsultation', handleReceiveEndConsultation);
      window.removeEventListener('auth-logout', handleAuthLogout);
      window.removeEventListener('clear-all-notifications', handleClearAllNotifications);
      window.removeEventListener('clear-notification', handleClearNotification);
      window.removeEventListener('notification-id-hydrated', handleNotificationIdHydrated);
    };
  }, []);

  // Fetch Doctors from backend with fallback
  const loadDoctors = useCallback(
    async (page: number = pageNumber) => {
      setIsLoading(true);
      setBackendError(undefined);

      try {
        const result = await fetchDoctorsApi(page, pageSize, currentToken);
        setDoctors(result.data.data || []);
        setPageNumber(result.data.pageNumber || page);
        setTotalItems(result.data.totalItems || result.data.data?.length || 0);
        const pages =
          result.data.totalPages ||
          result.data.totalpages ||
          Math.max(1, Math.ceil((result.data.totalItems || 1) / pageSize));
        setTotalPages(pages);
        setIsFallback(result.isFallback);
        if (result.error && result.isFallback) {
          setBackendError(result.error);
        }
      } catch (err: any) {
        setBackendError(err?.message || 'Error loading doctors');
      } finally {
        setIsLoading(false);
      }
    },
    [pageNumber, pageSize, currentToken]
  );

  useEffect(() => {
    loadDoctors(1);
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 5500);
  };

  return (
    <div className="min-h-screen bg-[#F0F4F9] text-slate-800 flex flex-col lg:flex-row antialiased">
      {/* 1. Sidebar (Desktop & Mobile Drawer) */}
      <PatientSidebar
        activeNav={activeNav}
        onSelectNav={(nav) => setActiveNav(nav as any)}
        onExitToPortal={onExitToPortal}
        patientName={patientDisplayName}
        patientEmail={userEmail}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Wrapper (Offset for fixed sidebar on large screens) */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72 pb-16 lg:pb-0">
        {/* 2. Top Navbar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Greeting: "Welcome, Patient" */}
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>Welcome, {patientDisplayName}</span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700">
                  Patient Portal
                </span>
              </h1>
              <p className="text-xs text-slate-400 font-medium hidden sm:block">
                Manage doctor consultations, clinic schedules & health appointments
              </p>
            </div>
          </div>

          {/* Right Header Utilities */}
          <div className="flex items-center gap-2 sm:gap-3">


            {/* Patient Notification Bell (Database + SignalR Real-Time) */}
            <PatientNotificationBell
              authToken={currentToken}
              onOpenConsultationChat={(doctorId, appointmentId, notificationId, notifDoctorName) => {
                handleJoinConsultation({
                  doctorId: String(doctorId),
                  appointmentId: Number(appointmentId),
                  doctorName: resolveDoctorName(appointmentId, doctorId, notifDoctorName),
                  notificationId,
                  message: 'Doctor Consultation Invite',
                });
              }}
              onRealTimeNotificationReceived={(notif) => {
                const apptId = notif.relatedEntityId || 101;
                const docId = notif.doctorId || 'doctor-1';
                setConsultationInvite({
                  message: notif.message,
                  doctorId: docId,
                  appointmentId: apptId,
                  doctorName: resolveDoctorName(apptId, docId, notif.doctorName, notif.message),
                  notificationId: notif.id,
                });
                showToast(`New Notification: ${notif.title}`);
              }}
            />

            {/* Exit to Registration Portal */}
            <button
              type="button"
              onClick={() => {
                logout();
                onExitToPortal();
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit Portal</span>
            </button>
          </div>
        </header>

        {/* 3. Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeNav === 'find-doctors' && (
            <FindDoctorsSection
              doctors={doctors}
              isLoading={isLoading}
              pageNumber={pageNumber}
              pageSize={pageSize}
              totalItems={totalItems}
              totalPages={totalPages}
              onPageChange={(p) => {
                setPageNumber(p);
                loadDoctors(p);
              }}
              onRefresh={() => loadDoctors(pageNumber)}
              onBookSuccess={showToast}
              onNavigateMyAppointments={() => setActiveNav('my-appointments')}
              patientAppointments={patientAppointments}
            />
          )}

          {activeNav === 'my-appointments' && (
            <MyAppointmentsSection
              onNavigateFindDoctors={() => setActiveNav('find-doctors')}
              appointments={patientAppointments}
              setAppointments={setPatientAppointments}
            />
          )}

          {activeNav === 'medical-records' && (
            <MedicalRecordsSection onShowToast={showToast} />
          )}

          {activeNav === 'profile' && <PatientProfileSection />}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (for quick thumb access) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-4 py-2 z-40 flex items-center justify-around shadow-lg">
        <button
          type="button"
          onClick={() => setActiveNav('find-doctors')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-colors ${
            activeNav === 'find-doctors' ? 'text-sky-600 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <Search className="w-5 h-5" />
          <span className="text-[10px]">Find Doctors</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('my-appointments')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-colors ${
            activeNav === 'my-appointments' ? 'text-sky-600 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <CalendarCheck className="w-5 h-5" />
          <span className="text-[10px]">Appointments</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('medical-records')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-colors ${
            activeNav === 'medical-records' ? 'text-sky-600 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <FileText className="w-5 h-5" />
          <span className="text-[10px]">Records</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNav('profile')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition-colors ${
            activeNav === 'profile' ? 'text-sky-600 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[10px]">Profile</span>
        </button>
      </nav>



      {/* Prominent Doctor Consultation Call / Invitation Toast Banner */}
      <AnimatePresence>
        {consultationInvite && !isPatientChatModalOpen && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.95 }}
            className="fixed top-20 right-4 sm:right-8 z-50 max-w-md w-full bg-slate-900/95 backdrop-blur-md text-white p-4 sm:p-5 rounded-2xl shadow-2xl border border-blue-500/40 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Stethoscope className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <h4 className="text-sm font-bold text-white">Consultation Invite</h4>
                  </div>
                  {(() => {
                    const uuidTestRegex = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
                    const uuidStripRegex = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
                    const rawName = (consultationInvite.doctorName || '').trim();
                    const cleanDoctorName =
                      rawName &&
                      !uuidTestRegex.test(rawName) &&
                      !/^doctor[-_\s]*\d+$/i.test(rawName)
                        ? rawName.replace(/^dr\.?\s+/i, '').trim()
                        : '';
                    const cleanMessage =
                      (consultationInvite.message || '')
                        .replace(uuidStripRegex, '')
                        .replace(/\s{2,}/g, ' ')
                        .trim() || 'Your doctor is waiting for you in the consultation room.';

                    return (
                      <>
                        <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                          {cleanMessage}
                        </p>
                        <p className="text-[11px] text-blue-300 font-medium mt-1">
                          {consultationInvite.appointmentId
                            ? `Appointment #${consultationInvite.appointmentId}`
                            : 'Consultation'}
                          {cleanDoctorName ? ` • Dr. ${cleanDoctorName}` : ' • Starting now'}
                        </p>
                      </>
                    );
                  })()}
                </div>
              </div>

              <button
                type="button"
                onClick={handleDismissConsultationInvite}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
                aria-label="Dismiss consultation invite"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800">
              <button
                type="button"
                onClick={handleDismissConsultationInvite}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => handleJoinConsultation(consultationInvite)}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-600/30 flex items-center gap-2 transition-all cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Join Consultation</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Patient Consultation Chat Modal */}
      {isPatientChatModalOpen && (() => {
        const currentApptId = activeConsultation?.appointmentId || consultationInvite?.appointmentId || null;
        const currentDocId = activeConsultation?.doctorId || consultationInvite?.doctorId || 'doctor-1';
        const matchedAppointment =
          patientAppointments.find(
            (apt) =>
              currentApptId !== null &&
              (Number(apt.id) === Number(currentApptId) ||
                Number((apt as any).appointmentId) === Number(currentApptId))
          ) || null;
        const dynamicDoctorName =
          matchedAppointment?.doctorName ||
          activeConsultation?.doctorName ||
          consultationInvite?.doctorName ||
          resolveDoctorName(currentApptId, currentDocId);

        return (
          <PatientChatModal
            isOpen={isPatientChatModalOpen}
            doctorId={currentDocId}
            appointmentId={currentApptId}
            appointment={matchedAppointment}
            consultation={activeConsultation || consultationInvite}
            doctorName={dynamicDoctorName}
            onClose={handleClosePatientChatModal}
          />
        );
      })()}

      {/* Floating AI Medical Assistant Chatbot */}
      <FloatingMedicalChatbot />
    </div>
  );
};
