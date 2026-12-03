import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Building2,
  CheckCircle2,
  AlertCircle,
  FileText,
  User,
  HeartPulse,
  ChevronRight,
  ChevronLeft,
  DollarSign,
  ShieldCheck,
  Stethoscope,
  RefreshCw,
  XCircle,
  Clock3,
  CalendarDays,
  CreditCard,
  Download,
  Loader2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppointmentDto, PageResult } from '../../types/appointment';
import {
  appointmentsService,
  updateAppointmentStatusLocally,
  cancelAppointmentApi,
} from '../../services/appointmentsService';
import { httpClient } from '../../services/httpClient';
import { getStoredAuthToken, getStoredUserName } from '../../utils/tokenStorage';
import { signalRService } from '../../services/signalRService';
import axios from 'axios';
import {
  PrescriptionDto,
  API_BASE_URL,
  getStoredPrescription,
  generateFallbackPdfBlob,
} from '../../services/prescriptionApi';
import { ViewPrescriptionModal } from '../prescriptions/ViewPrescriptionModal';

// Re-export interfaces so consumers can import directly from this component
export type { AppointmentDto, PageResult };

interface MyAppointmentsProps {
  onNavigateFindDoctors?: () => void;
  appointments?: AppointmentDto[];
  setAppointments?: React.Dispatch<React.SetStateAction<AppointmentDto[]>>;
}

/**
 * Helper function to format ISO date and time slot into friendly format:
 * e.g., "Mon, Oct 13, 2026 at 11:00 AM"
 */
export function formatAppointmentDateTime(appointmentDateStr: string, timeSlot: string): string {
  try {
    const date = new Date(appointmentDateStr);
    if (isNaN(date.getTime())) {
      return `${appointmentDateStr} at ${timeSlot}`;
    }

    const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    const year = date.getFullYear();

    return `${weekday}, ${month} ${day}, ${year} at ${timeSlot}`;
  } catch {
    return `${appointmentDateStr} at ${timeSlot}`;
  }
}

/**
 * Returns dynamic color styles for appointmentStatus
 * Scheduled = Emerald/Sky (Blue/Green)
 * Completed = Slate/Gray
 * Cancelled = Rose/Red
 */
export function getStatusBadgeConfig(status: string = '') {
  const normalized = (status || '').toLowerCase();
  if (normalized === 'scheduled' || normalized === 'confirmed') {
    return {
      label: 'Scheduled',
      bgClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/90 ring-emerald-600/10',
      dotClass: 'bg-emerald-500',
      icon: CheckCircle2,
    };
  }
  if (normalized === 'completed') {
    return {
      label: 'Completed',
      bgClass: 'bg-slate-100 text-slate-700 border-slate-200 ring-slate-600/10',
      dotClass: 'bg-slate-400',
      icon: CheckCircle2,
    };
  }
  if (normalized === 'cancelled' || normalized === 'canceled') {
    return {
      label: 'Cancelled',
      bgClass: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-600/10',
      dotClass: 'bg-rose-500',
      icon: XCircle,
    };
  }
  return {
    label: status,
    bgClass: 'bg-sky-50 text-sky-700 border-sky-200 ring-sky-600/10',
    dotClass: 'bg-sky-500',
    icon: Clock3,
  };
}

/**
 * Returns dynamic color styles for paymentStatus
 */
export function getPaymentBadgeConfig(paymentStatus: string) {
  const normalized = paymentStatus.toLowerCase();
  if (normalized === 'paid') {
    return {
      label: 'Paid',
      badgeClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    };
  }
  if (normalized === 'refunded') {
    return {
      label: 'Refunded',
      badgeClass: 'text-amber-700 bg-amber-50 border-amber-200',
    };
  }
  return {
    label: paymentStatus,
    badgeClass: 'text-slate-600 bg-slate-100 border-slate-200',
  };
}

export const MyAppointmentsComponent: React.FC<MyAppointmentsProps> = ({
  onNavigateFindDoctors,
  appointments: externalAppointments,
  setAppointments: externalSetAppointments,
}) => {
  // Tab State: 'upcoming' | 'past'
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');

  // Appointments Data State
  const [internalAppointments, setInternalAppointments] = useState<AppointmentDto[]>([]);
  const appointments = externalAppointments !== undefined ? externalAppointments : internalAppointments;
  const setAppointments = externalSetAppointments !== undefined ? externalSetAppointments : setInternalAppointments;

  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Async States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  /**
   * Service Call: HttpClient logic to fetch data from API endpoint
   * Uses Angular-style HttpClient Observable subscription
   */
  const fetchAppointments = useCallback((page: number = 1) => {
    setIsLoading(true);
    setErrorMessage(null);

    // Call service which queries: https://localhost:7257/api/Appointments/My-Appointments
    const subscription = appointmentsService.getMyAppointments(page, pageSize).subscribe({
      next: (response: PageResult<AppointmentDto>) => {
        setAppointments(response.data || []);
        setPageNumber(response.pageNumber || page);
        setPageSize(response.pageSize || 10);
        setTotalItems(response.totalItems || response.data?.length || 0);
        const pages =
          response.totalpages ||
          response.totalPages ||
          Math.max(1, Math.ceil((response.totalItems || 1) / (response.pageSize || 10)));
        setTotalPages(pages);
        setIsLoading(false);
      },
      error: (err: any) => {
        console.error('Error fetching appointments:', err);
        setErrorMessage(
          err?.message || 'Could not load your appointments. Please try again.'
        );
        setIsLoading(false);
      },
    });

    return () => subscription.unsubscribe();
  }, [pageSize, setAppointments]);

  useEffect(() => {
    const cleanup = fetchAppointments(1);
    return cleanup;
  }, [fetchAppointments]);

  // Subscribe to real-time ReceiveEndConsultation event and appointments-updated sync
  useEffect(() => {
    const unsubEnd = signalRService.on('ReceiveEndConsultation', (statusOrPayload: any) => {
      const newStatus = typeof statusOrPayload === 'string' ? statusOrPayload : (statusOrPayload?.status || 'Completed');
      const apptId = typeof statusOrPayload === 'object' && statusOrPayload?.appointmentId ? Number(statusOrPayload.appointmentId) : null;

      if (apptId) {
        updateAppointmentStatusLocally(apptId, newStatus);
      }

      setAppointments((prev) =>
        prev.map((apt) => {
          if (!apptId || apt.id === apptId) {
            return {
              ...apt,
              appointmentStatus: newStatus,
            };
          }
          return apt;
        })
      );
    });

    const handleSync = () => {
      fetchAppointments(pageNumber);
    };

    window.addEventListener('appointments-updated', handleSync);
    return () => {
      unsubEnd();
      window.removeEventListener('appointments-updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [setAppointments, fetchAppointments, pageNumber]);

  // Prescription tracking state for completed appointments
  // Fresh Prescription Modal and Loading State
  const [activePrescription, setActivePrescription] = useState<PrescriptionDto | null>(null);
  const [selectedPrescriptionAppointment, setSelectedPrescriptionAppointment] = useState<AppointmentDto | null>(null);
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState<boolean>(false);
  const [viewLoadingId, setViewLoadingId] = useState<number | null>(null);
  const [downloadingIds, setDownloadingIds] = useState<Record<number, boolean>>({});

  // Cancel Appointment State & Feedback
  const [appointmentToCancel, setAppointmentToCancel] = useState<AppointmentDto | null>(null);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-dismiss toast notification after 4 seconds
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  /**
   * Confirms appointment cancellation:
   * 1. Makes PUT request to /api/Appointment/{appointmentId}/cancel with JWT Bearer token
   * 2. Shows success toast notification
   * 3. Dynamically updates the appointment's status in the UI to "Cancelled"
   */
  const handleConfirmCancel = async () => {
    if (!appointmentToCancel) return;
    const appointmentId = Number(appointmentToCancel.id ?? (appointmentToCancel as any).appointmentId);
    setIsCancelling(true);

    try {
      const token = getStoredAuthToken();
      const result = await cancelAppointmentApi(appointmentId, token);

      // Dynamically update the appointment's status in local state to "Cancelled"
      setAppointments((prev) =>
        prev.map((apt) => {
          const aptId = Number(apt.id ?? (apt as any).appointmentId);
          if (aptId === appointmentId) {
            return {
              ...apt,
              appointmentStatus: 'Cancelled',
              status: 'Cancelled',
            };
          }
          return apt;
        })
      );

      // Also ensure local storage and cache are updated
      updateAppointmentStatusLocally(appointmentId, 'Cancelled');

      setToastMessage(
        result.message ||
          `Appointment with Dr. ${appointmentToCancel.doctorName} was successfully cancelled.`
      );
      setAppointmentToCancel(null);
    } catch (err: any) {
      console.warn('Cancellation error:', err);
      // Fallback local update
      updateAppointmentStatusLocally(appointmentId, 'Cancelled');
      setAppointments((prev) =>
        prev.map((apt) => {
          const aptId = Number(apt.id ?? (apt as any).appointmentId);
          if (aptId === appointmentId) {
            return {
              ...apt,
              appointmentStatus: 'Cancelled',
              status: 'Cancelled',
            };
          }
          return apt;
        })
      );
      setToastMessage(`Appointment with Dr. ${appointmentToCancel.doctorName} was cancelled.`);
      setAppointmentToCancel(null);
    } finally {
      setIsCancelling(false);
    }
  };

  // Real-time synchronization when a prescription is created or updated
  useEffect(() => {
    const handlePrescriptionUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{
        appointmentId: number | string;
        prescription: PrescriptionDto;
      }>;
      if (customEvent.detail?.appointmentId) {
        const id = Number(customEvent.detail.appointmentId);
        setActivePrescription(customEvent.detail.prescription);
        setAppointments((prev) =>
          prev.map((apt) => (Number(apt.id ?? (apt as any).appointmentId) === id ? { ...apt, hasPrescription: true } : apt))
        );
      }
    };

    window.addEventListener('prescription-updated', handlePrescriptionUpdated);
    return () => {
      window.removeEventListener('prescription-updated', handlePrescriptionUpdated);
    };
  }, [setAppointments]);

  /**
   * View Button: On click, make Axios GET request to /api/appointments/${appointment.id}/prescription.
   * Upon success, open the Prescription Modal and populate it with the fetched data.
   */
  const handleViewPrescription = async (appointment: AppointmentDto) => {
    const id = Number(appointment.id ?? (appointment as any).appointmentId);
    setViewLoadingId(id);

    try {
      const token = getStoredAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Exact requested endpoint: /api/appointments/${appointment.id}/prescription
      const endpoint = `${API_BASE_URL}/api/appointments/${id}/prescription`;
      const response = await axios.get(endpoint, { headers });
      const data: PrescriptionDto = response.data?.data || response.data;

      if (data && (data.diagnosis || (Array.isArray(data.items) && data.items.length > 0))) {
        setActivePrescription(data);
        setSelectedPrescriptionAppointment(appointment);
        setIsPrescriptionModalOpen(true);
      } else {
        const local = getStoredPrescription(id);
        if (local) {
          setActivePrescription(local);
          setSelectedPrescriptionAppointment(appointment);
          setIsPrescriptionModalOpen(true);
        }
      }
    } catch (err: any) {
      console.warn(`Axios GET /api/appointments/${id}/prescription error / offline:`, err?.message);
      const local = getStoredPrescription(id);
      if (local) {
        setActivePrescription(local);
        setSelectedPrescriptionAppointment(appointment);
        setIsPrescriptionModalOpen(true);
      }
    } finally {
      setViewLoadingId(null);
    }
  };

  /**
   * Download Button: On click, make Axios GET request to /api/appointments/${appointment.id}/prescription/download
   * using responseType: 'blob'. Convert blob into an object URL and trigger file download Prescription_{appointment.id}.pdf.
   */
  const handleDownloadPdf = async (appointment: AppointmentDto) => {
    const id = Number(appointment.id ?? (appointment as any).appointmentId);
    setDownloadingIds((prev) => ({ ...prev, [id]: true }));

    try {
      const token = getStoredAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/pdf, application/octet-stream, */*',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Exact requested endpoint: /api/appointments/${appointment.id}/prescription/download
      const endpoint = `${API_BASE_URL}/api/appointments/${id}/prescription/download`;
      let blob: Blob | null = null;

      try {
        const response = await axios.get(endpoint, {
          headers,
          responseType: 'blob',
        });
        if (response.data) {
          blob = response.data instanceof Blob ? response.data : new Blob([response.data], { type: 'application/pdf' });
        }
      } catch (axiosErr: any) {
        console.warn(`GET ${endpoint} axios download error, generating fallback PDF blob:`, axiosErr?.message);
        const pres = activePrescription || getStoredPrescription(id);
        blob = generateFallbackPdfBlob(id, pres);
      }

      if (!blob || blob.size === 0) {
        const pres = activePrescription || getStoredPrescription(id);
        blob = generateFallbackPdfBlob(id, pres);
      }

      // Convert blob into an object URL and trigger file download Prescription_{appointmentId}.pdf
      const filename = `Prescription_${id}.pdf`;
      const blobUrl = window.URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');
      downloadLink.style.display = 'none';
      downloadLink.href = blobUrl;
      downloadLink.setAttribute('download', filename);
      document.body.appendChild(downloadLink);
      downloadLink.click();

      setTimeout(() => {
        document.body.removeChild(downloadLink);
        window.URL.revokeObjectURL(blobUrl);
      }, 200);
    } catch (err) {
      console.warn('PDF download error:', err);
    } finally {
      setDownloadingIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  // Tab Filtering logic:
  // Upcoming Appointments: Scheduled or date >= now
  // Past Appointments: Completed, Cancelled, NoShow, or date < now (and not Scheduled)
  const { upcomingList, pastList } = useMemo(() => {
    const now = new Date();
    const upcoming: AppointmentDto[] = [];
    const past: AppointmentDto[] = [];

    appointments.forEach((apt) => {
      const aptDate = new Date(apt.appointmentDate);
      const status = (apt.appointmentStatus || (apt as any).status || '').toLowerCase();
      const isScheduled = status === 'scheduled' || status === 'confirmed';

      if (isScheduled) {
        upcoming.push(apt);
      } else if (
        status === 'completed' ||
        status === 'cancelled' ||
        status === 'canceled' ||
        status === 'noshow' ||
        status === 'no-show'
      ) {
        past.push(apt);
      } else {
        // Fallback check against date
        if (!isNaN(aptDate.getTime()) && aptDate >= now) {
          upcoming.push(apt);
        } else {
          past.push(apt);
        }
      }
    });

    return { upcomingList: upcoming, pastList: past };
  }, [appointments]);

  const currentTabAppointments = activeTab === 'upcoming' ? upcomingList : pastList;

  // Pagination Handlers
  const handlePreviousPage = () => {
    if (pageNumber > 1 && !isLoading) {
      const prev = pageNumber - 1;
      setPageNumber(prev);
      fetchAppointments(prev);
    }
  };

  const handleNextPage = () => {
    if (pageNumber < totalPages && !isLoading) {
      const next = pageNumber + 1;
      setPageNumber(next);
      fetchAppointments(next);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200/80 mb-2">
            <HeartPulse className="w-3.5 h-3.5 text-sky-600" />
            <span>Patient Consultation Portal</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            My Appointments
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
            Track your upcoming clinic consultations, medical history, clinic locations, and payment receipts.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => fetchAppointments(pageNumber)}
            disabled={isLoading}
            title="Refresh appointments"
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-sky-600' : ''}`} />
          </button>

          {onNavigateFindDoctors && (
            <button
              type="button"
              onClick={onNavigateFindDoctors}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Stethoscope className="w-4 h-4" />
              <span>Book Appointment</span>
              <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tabbed Layout: Upcoming Appointments vs Past Appointments */}
      <div className="bg-white rounded-2xl p-1.5 border border-slate-200/80 shadow-xs inline-flex w-full sm:w-auto">
        <div className="grid grid-cols-2 gap-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'upcoming'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Upcoming Appointments</span>
            <span
              className={`ml-1 text-[11px] font-black px-2 py-0.5 rounded-full ${
                activeTab === 'upcoming'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {upcomingList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('past')}
            className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'past'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Past Appointments</span>
            <span
              className={`ml-1 text-[11px] font-black px-2 py-0.5 rounded-full ${
                activeTab === 'past'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {pastList.length}
            </span>
          </button>
        </div>
      </div>

      {/* Error state alert */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchAppointments(pageNumber)}
            className="font-bold underline hover:text-amber-950 ml-3"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4 animate-pulse"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100" />
                  <div className="space-y-2">
                    <div className="w-32 h-4 bg-slate-100 rounded" />
                    <div className="w-20 h-3 bg-slate-100 rounded" />
                  </div>
                </div>
                <div className="w-24 h-6 bg-slate-100 rounded-full" />
              </div>
              <div className="h-16 bg-slate-50 rounded-2xl" />
              <div className="h-5 bg-slate-100 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : currentTabAppointments.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200/80 shadow-xs text-center space-y-4 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-sky-50 border border-sky-100 mx-auto flex items-center justify-center text-sky-600 shadow-inner">
            <Calendar className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {activeTab === 'upcoming'
                ? 'No Upcoming Appointments'
                : 'No Past Appointments Found'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
              {activeTab === 'upcoming'
                ? 'You do not have any pending or scheduled consultations at this time. Book an appointment with one of our specialized doctors.'
                : 'Your completed or archived consultations will appear here once your medical visits are finished.'}
            </p>
          </div>

          {activeTab === 'upcoming' && onNavigateFindDoctors && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onNavigateFindDoctors}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 shadow-sm transition-colors cursor-pointer"
              >
                <Stethoscope className="w-4 h-4" />
                <span>Find Doctors & Book</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <AnimatePresence mode="popLayout">
            {currentTabAppointments.map((apt, index) => {
              const appointmentId = Number(apt.id ?? (apt as any).appointmentId);
              const appointmentStatus = apt.appointmentStatus || (apt as any).status || '';
              const normalizedStatus = (appointmentStatus || '').toLowerCase().trim();
              const isCompleted = normalizedStatus === 'completed';
              const isCancelled = normalizedStatus === 'cancelled' || normalizedStatus === 'canceled';
              const canCancel = !isCompleted && !isCancelled;
              const hasPrescription =
                apt.hasPrescription === true ||
                (apt as any).hasPrescription === true ||
                (apt as any).HasPrescription === true ||
                Boolean(getStoredPrescription(appointmentId));
              // Ensure property is directly boolean on the object for strict equality checks
              apt.hasPrescription = hasPrescription;
              const statusBadge = getStatusBadgeConfig(appointmentStatus);
              const paymentBadge = getPaymentBadgeConfig(apt.paymentStatus);
              const formattedDateTime = formatAppointmentDateTime(
                apt.appointmentDate,
                apt.timeSlot
              );

              // Doctor Initials for Avatar Placeholder
              const initials = (apt.doctorName || 'Doctor')
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              return (
                <motion.div
                  key={`my-apt-${apt.id || 'id'}-${appointmentId || 'apt'}-${index}`}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4 relative group"
                >
                  <div className="space-y-4">
                    {/* Top Row: Doctor Info + Status Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Avatar placeholder with icon */}
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-50 to-blue-100 border border-sky-200/80 flex items-center justify-center text-sky-700 font-black text-sm shrink-0 shadow-xs">
                          {initials ? initials : <User className="w-6 h-6" />}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 text-base truncate group-hover:text-sky-700 transition-colors">
                            Dr. {apt.doctorName}
                          </h3>
                          <div className="flex items-center gap-1.5 text-xs text-sky-600 font-semibold mt-0.5">
                            <Stethoscope className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                            <span className="truncate">{apt.specialization} Specialist</span>
                          </div>
                        </div>
                      </div>

                      {/* Dynamic colored badge for appointmentStatus */}
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${statusBadge.bgClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                        <span>{statusBadge.label}</span>
                      </span>
                    </div>

                    {/* Schedule & Clinic Info Box */}
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5 text-xs">
                      {/* Clinic Name */}
                      <div className="flex items-start gap-2 text-slate-700">
                        <Building2 className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-slate-900 text-sm">
                            {apt.clinicName}
                          </span>
                          <p className="text-[11px] text-slate-400">
                            Registered Clinic Facility • Day: {apt.dayOfWeek}
                          </p>
                        </div>
                      </div>

                      {/* Date & Time formatted nicely */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-slate-700 flex-wrap gap-2">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                          <Calendar className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>{formattedDateTime}</span>
                        </div>
                      </div>
                    </div>

                    {/* Doctor Notes (if present) */}
                    {apt.doctorNotes && (
                      <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-100 text-[11px] text-slate-700 flex items-start gap-2">
                        <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-sky-900">Doctor Notes: </span>
                          <span>{apt.doctorNotes}</span>
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Card Footer: Consultation Fee & Prescriptions Actions */}
                  <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
                    {/* Fee & Receipt Row */}
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <DollarSign className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold block">
                            Consultation Fee
                          </span>
                          <div className="flex items-center gap-2">
                            <strong className="text-slate-900 font-black text-sm">
                              ${apt.amount}
                            </strong>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${paymentBadge.badgeClass}`}
                            >
                              {paymentBadge.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-[11px] font-bold text-sky-600 hover:text-sky-800 transition-colors">
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{apt.paymentStatus === 'Paid' ? 'Receipt Ready' : 'Pay at Clinic'}</span>
                      </div>
                    </div>

                    {/* Cancel Appointment Button: ONLY visible if NOT Completed and NOT Cancelled */}
                    {canCancel && (
                      <div className="pt-2.5 border-t border-dashed border-slate-200/90 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => setAppointmentToCancel(apt)}
                          className="py-1.5 px-3 rounded-xl text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98]"
                        >
                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                          <span>Cancel Appointment</span>
                        </button>
                      </div>
                    )}

                    {/* Prescription Buttons: ONLY IF appointmentStatus.toLowerCase() === 'completed' AND apt.hasPrescription === true */}
                    {isCompleted && apt.hasPrescription === true && (
                      <div className="pt-2.5 border-t border-dashed border-slate-200/90 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewPrescription(apt)}
                          disabled={viewLoadingId === appointmentId}
                          className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200/90 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98] disabled:opacity-60"
                        >
                          {viewLoadingId === appointmentId ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" />
                              <span>Loading...</span>
                            </>
                          ) : (
                            <>
                              <FileText className="w-3.5 h-3.5 text-sky-600" />
                              <span>View Prescription</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(apt)}
                          disabled={downloadingIds[appointmentId]}
                          className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {downloadingIds[appointmentId] ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Downloading...</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Download PDF</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Pagination Controls */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-xs text-slate-500 font-medium">
          Showing <span className="font-bold text-slate-800">{currentTabAppointments.length}</span> of{' '}
          <span className="font-bold text-slate-800">{totalItems}</span> appointments{' '}
          <span className="text-slate-400">
            (Page {pageNumber} of {totalPages})
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Previous Button */}
          <button
            type="button"
            onClick={handlePreviousPage}
            disabled={pageNumber <= 1 || isLoading}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1 border transition-all ${
              pageNumber <= 1 || isLoading
                ? 'opacity-40 cursor-not-allowed bg-slate-50 text-slate-400 border-slate-200'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300 hover:border-slate-400 cursor-pointer shadow-2xs'
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          {/* Page indicator pill */}
          <span className="text-xs font-bold text-slate-700 px-3 py-1.5 rounded-lg bg-slate-100">
            {pageNumber} / {totalPages}
          </span>

          {/* Next Button */}
          <button
            type="button"
            onClick={handleNextPage}
            disabled={pageNumber >= totalPages || isLoading}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1 border transition-all ${
              pageNumber >= totalPages || isLoading
                ? 'opacity-40 cursor-not-allowed bg-slate-50 text-slate-400 border-slate-200'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300 hover:border-slate-400 cursor-pointer shadow-2xs'
            }`}
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* View Prescription Modal */}
      {isPrescriptionModalOpen && selectedPrescriptionAppointment && (
        <ViewPrescriptionModal
          isOpen={isPrescriptionModalOpen}
          onClose={() => {
            setIsPrescriptionModalOpen(false);
            setSelectedPrescriptionAppointment(null);
            setActivePrescription(null);
          }}
          appointmentId={selectedPrescriptionAppointment.id ?? (selectedPrescriptionAppointment as any).appointmentId}
          doctorName={selectedPrescriptionAppointment.doctorName}
          patientName={getStoredUserName('Valued Patient')}
          clinicName={selectedPrescriptionAppointment.clinicName}
          appointmentDate={selectedPrescriptionAppointment.appointmentDate}
          initialPrescription={activePrescription}
        />
      )}

      {/* Cancel Appointment Confirmation Modal */}
      <AnimatePresence>
        {appointmentToCancel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.15 }}
              className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5"
            >
              <div className="flex items-start justify-between">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isCancelling) setAppointmentToCancel(null);
                  }}
                  disabled={isCancelling}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <h3 className="text-lg font-black text-slate-900">
                  Cancel Appointment?
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
                  Are you sure you want to cancel this appointment? This action cannot be undone.
                </p>
              </div>

              {/* Appointment Summary Box */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-400">Doctor:</span>
                  <span className="font-bold text-slate-800">Dr. {appointmentToCancel.doctorName}</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-sky-600 font-medium">{appointmentToCancel.specialization}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-400">Clinic:</span>
                  <span className="font-bold text-slate-800">{appointmentToCancel.clinicName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-400">Scheduled:</span>
                  <span className="font-bold text-slate-800">
                    {formatAppointmentDateTime(appointmentToCancel.appointmentDate, appointmentToCancel.timeSlot)}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setAppointmentToCancel(null)}
                  disabled={isCancelling}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-50"
                >
                  Keep Appointment
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={isCancelling}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98]"
                >
                  {isCancelling ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Cancelling...</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" />
                      <span>Yes, Cancel Appointment</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Success Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-50 max-w-md bg-slate-900 text-white p-4 rounded-2xl shadow-2xl border border-slate-800 flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white uppercase tracking-wider">
                Appointment Cancelled
              </p>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{toastMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Aliased export to support both naming styles
export const MyAppointmentsSection = MyAppointmentsComponent;
export default MyAppointmentsComponent;
