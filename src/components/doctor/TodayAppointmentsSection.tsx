import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar,
  Clock,
  User,
  Video,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CalendarDays,
  CalendarX2,
  Stethoscope,
  ExternalLink,
  MessageSquare,
  FilePlus,
  FileText,
  Download,
  Loader2,
  FolderOpen,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { DoctorTodayAppointmentDto } from '../../types/doctorAppointment';
import { fetchDoctorDashboardApi, mapDoctorAppointment } from '../../services/doctorAppointmentsApi';
import {
  PrescriptionDto,
  API_BASE_URL,
  getStoredPrescription,
  generateFallbackPdfBlob,
} from '../../services/prescriptionApi';
import { getStoredUserName, getStoredAuthToken } from '../../utils/tokenStorage';
import { extractIntegerPatientId } from '../../services/medicalRecordsService';
import { WritePrescriptionModal } from '../prescriptions/WritePrescriptionModal';
import { ViewPrescriptionModal } from '../prescriptions/ViewPrescriptionModal';
import { PatientMedicalHistoryDrawer } from './PatientMedicalHistoryDrawer';

interface TodayAppointmentsSectionProps {
  authToken?: string | null;
  onStartConsultation?: (appointment: DoctorTodayAppointmentDto) => void;
  appointments?: DoctorTodayAppointmentDto[];
  setAppointments?: React.Dispatch<React.SetStateAction<DoctorTodayAppointmentDto[]>>;
}

export const TodayAppointmentsSection: React.FC<TodayAppointmentsSectionProps> = ({
  authToken,
  onStartConsultation,
  appointments: externalAppointments,
  setAppointments: externalSetAppointments,
}) => {
  const [internalAppointments, setInternalAppointments] = useState<DoctorTodayAppointmentDto[]>([]);

  const appointments = externalAppointments !== undefined ? externalAppointments : internalAppointments;
  const setAppointments = externalSetAppointments !== undefined ? externalSetAppointments : setInternalAppointments;

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(false);

  // Pagination state
  const [pageNumber, setPageNumber] = useState(1);
  const [pageSize] = useState(6);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filter & Search state
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Scheduled' | 'Completed' | 'Cancelled'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Active consultation state (for visual feedback)
  const [activeConsultationId, setActiveConsultationId] = useState<number | null>(null);

  // Prescription tracking state for completed appointments
  const [prescriptionsMap, setPrescriptionsMap] = useState<Record<number, PrescriptionDto | null>>({});
  const [downloadingIds, setDownloadingIds] = useState<Record<number, boolean>>({});
  const [selectedAppointmentForWrite, setSelectedAppointmentForWrite] = useState<DoctorTodayAppointmentDto | null>(null);
  const [selectedAppointmentForView, setSelectedAppointmentForView] = useState<DoctorTodayAppointmentDto | null>(null);
  const [selectedAppointmentForRecords, setSelectedAppointmentForRecords] = useState<DoctorTodayAppointmentDto | null>(null);

  const handleViewPrescriptionClick = async (appointment: DoctorTodayAppointmentDto) => {
    setSelectedAppointmentForView(appointment);
    // Axios GET call using exact endpoint: /api/appointments/${appointment.appointmentId}/prescription
    try {
      const token = authToken || getStoredAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const endpoint = `${API_BASE_URL}/api/appointments/${appointment.appointmentId}/prescription`;
      const response = await axios.get(endpoint, { headers });
      const data = response.data?.data || response.data;
      if (data && (data.diagnosis || (Array.isArray(data.items) && data.items.length > 0))) {
        setPrescriptionsMap((prev) => ({
          ...prev,
          [appointment.appointmentId]: data,
        }));
      }
    } catch (err: any) {
      console.warn(`Axios GET /api/appointments/${appointment.appointmentId}/prescription error:`, err?.message);
      const local = getStoredPrescription(appointment.appointmentId);
      if (local) {
        setPrescriptionsMap((prev) => ({
          ...prev,
          [appointment.appointmentId]: local,
        }));
      }
    }
  };

  const handleDownloadPdf = async (appointment: DoctorTodayAppointmentDto) => {
    setDownloadingIds((prev) => ({ ...prev, [appointment.appointmentId]: true }));
    try {
      const token = authToken || getStoredAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/pdf, application/octet-stream, */*',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Axios GET call using exact endpoint: /api/appointments/${appointment.appointmentId}/prescription/download
      const endpoint = `${API_BASE_URL}/api/appointments/${appointment.appointmentId}/prescription/download`;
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
        console.warn(`GET ${endpoint} axios download error:`, axiosErr?.message);
        const pres = prescriptionsMap[appointment.appointmentId] || getStoredPrescription(appointment.appointmentId);
        blob = generateFallbackPdfBlob(appointment.appointmentId, pres);
      }

      if (!blob || blob.size === 0) {
        const pres = prescriptionsMap[appointment.appointmentId] || getStoredPrescription(appointment.appointmentId);
        blob = generateFallbackPdfBlob(appointment.appointmentId, pres);
      }

      const filename = `Prescription_${appointment.appointmentId}.pdf`;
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
      setDownloadingIds((prev) => ({ ...prev, [appointment.appointmentId]: false }));
    }
  };

  const loadAppointments = useCallback(
    async (page: number = pageNumber) => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetchDoctorDashboardApi(page, pageSize, authToken);
        const mappedList = (response.data.data || []).map(mapDoctorAppointment);
        setAppointments(mappedList);
        setPageNumber(response.data.pageNumber || page);
        setTotalItems(response.data.totalItems || 0);
        setTotalPages(response.data.totalPages || response.data.totalpages || 1);
        setIsFallback(response.isFallback);
        if (response.error && response.isFallback) {
          // Keep soft fallback notice
          console.info('Backend unreachable, using offline fallback data:', response.error);
        }
      } catch (err: any) {
        setErrorMessage(err?.message || 'Failed to fetch appointments. Please check connection.');
      } finally {
        setIsLoading(false);
      }
    },
    [authToken, pageSize]
  );

  useEffect(() => {
    loadAppointments(pageNumber);
  }, [loadAppointments, pageNumber]);

  // Real-time synchronization when a prescription is created or updated
  useEffect(() => {
    const handlePrescriptionUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{
        appointmentId: number | string;
        prescription: PrescriptionDto;
      }>;
      if (customEvent.detail?.appointmentId) {
        const id = Number(customEvent.detail.appointmentId);
        setPrescriptionsMap((prev) => ({
          ...prev,
          [id]: customEvent.detail.prescription,
        }));
        setAppointments((prev) =>
          prev.map((apt) =>
            apt.appointmentId === id ? { ...apt, hasPrescription: true } : apt
          )
        );
      }
    };

    window.addEventListener('prescription-updated', handlePrescriptionUpdated);
    return () => {
      window.removeEventListener('prescription-updated', handlePrescriptionUpdated);
    };
  }, [setAppointments]);

  // Client-side filtering for search & status tab
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      const matchesStatus =
        statusFilter === 'ALL'
          ? true
          : apt.status.toLowerCase() === statusFilter.toLowerCase();

      const matchesSearch =
        searchQuery.trim() === ''
          ? true
          : apt.patientName.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
            apt.timeSlot.toLowerCase().includes(searchQuery.toLowerCase().trim());

      return matchesStatus && matchesSearch;
    });
  }, [appointments, statusFilter, searchQuery]);

  // Helper: Format ISO date string nicely (e.g. "Wed, Oct 14, 2026")
  const formatDate = (isoString: string): string => {
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return isoString;
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  // Helper: Extract Initials from Patient Name
  const getInitials = (name: string): string => {
    if (!name) return 'PT';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // Helper: Dynamic Color Badge for Appointment Status
  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    switch (s) {
      case 'scheduled':
        return {
          bg: 'bg-emerald-50',
          text: 'text-emerald-700',
          border: 'border-emerald-200/80',
          dot: 'bg-emerald-500',
          label: 'Scheduled',
        };
      case 'completed':
        return {
          bg: 'bg-slate-100',
          text: 'text-slate-700',
          border: 'border-slate-200',
          dot: 'bg-slate-400',
          label: 'Completed',
        };
      case 'cancelled':
        return {
          bg: 'bg-rose-50',
          text: 'text-rose-700',
          border: 'border-rose-200/80',
          dot: 'bg-rose-500',
          label: 'Cancelled',
        };
      case 'noshow':
      case 'no-show':
        return {
          bg: 'bg-amber-50',
          text: 'text-amber-700',
          border: 'border-amber-200/80',
          dot: 'bg-amber-500',
          label: 'No Show',
        };
      case 'in-progress':
      case 'inprogress':
        return {
          bg: 'bg-sky-50',
          text: 'text-sky-700',
          border: 'border-sky-200/80',
          dot: 'bg-sky-500 animate-pulse',
          label: 'In Progress',
        };
      default:
        return {
          bg: 'bg-amber-50',
          text: 'text-amber-700',
          border: 'border-amber-200/80',
          dot: 'bg-amber-500',
          label: status,
        };
    }
  };

  // Color Palette for Patient Avatars
  const getAvatarGradient = (id: number) => {
    const gradients = [
      'from-teal-500 to-emerald-600',
      'from-blue-500 to-indigo-600',
      'from-violet-500 to-purple-600',
      'from-amber-500 to-orange-600',
      'from-cyan-500 to-blue-600',
      'from-rose-500 to-pink-600',
    ];
    return gradients[id % gradients.length];
  };

  const handleStartConsultationClick = (appointment: DoctorTodayAppointmentDto) => {
    setActiveConsultationId(appointment.appointmentId);
    if (onStartConsultation) {
      onStartConsultation(appointment);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Bar: Title, Live Date & Refresh */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-teal-50 text-teal-600 border border-teal-100">
              <CalendarDays className="w-5 h-5" />
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Today&apos;s Appointments
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time schedule for patient consultations & clinical sessions.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Status Fallback indicator if backend offline */}
          {isFallback && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Offline Data
            </span>
          )}

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => loadAppointments(pageNumber)}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            aria-label="Refresh appointments"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 2. Filter & Search Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Tabs: All / Scheduled / Completed */}
        <div className="flex items-center p-1 bg-slate-100/80 rounded-xl w-full sm:w-auto">
          {(['ALL', 'Scheduled', 'Completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab === 'ALL' ? 'All Today' : tab}
            </button>
          ))}
        </div>

        {/* Patient Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient name or slot..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* 3. Error Banner (if any) */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-3 text-rose-800 text-xs">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold">Error loading appointments</p>
            <p className="mt-0.5 text-rose-600 leading-relaxed">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => loadAppointments(pageNumber)}
            className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold hover:bg-rose-700 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4. Appointments Grid (1 col mobile, 2 col tablet, 3 col desktop) */}
      {isLoading ? (
        /* Loading Skeleton Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs animate-pulse space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-200" />
                  <div className="space-y-1.5">
                    <div className="w-28 h-4 bg-slate-200 rounded" />
                    <div className="w-20 h-3 bg-slate-100 rounded" />
                  </div>
                </div>
                <div className="w-16 h-6 bg-slate-200 rounded-full" />
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="w-3/4 h-3 bg-slate-100 rounded" />
                <div className="w-1/2 h-3 bg-slate-100 rounded" />
              </div>
              <div className="w-full h-10 bg-slate-200 rounded-xl mt-4" />
            </div>
          ))}
        </div>
      ) : filteredAppointments.length === 0 ? (
        /* 5. Empty State Message */
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center max-w-lg mx-auto shadow-xs">
          <div className="w-20 h-20 rounded-3xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center mx-auto mb-4">
            <CalendarX2 className="w-10 h-10 stroke-[1.5]" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 tracking-tight">
            No Appointments Today
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-2 max-w-sm mx-auto leading-relaxed">
            {searchQuery
              ? `No appointments match "${searchQuery}". Try clearing the search query or status filter.`
              : 'You do not have any patient appointments scheduled for today. New bookings will automatically appear here.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => loadAppointments(1)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-md shadow-teal-600/20 transition-all cursor-pointer"
            >
              Refresh Schedule
            </button>
          </div>
        </div>
      ) : (
        /* Responsive Grid: 1 col on mobile, 2 col on tablet, 3 col on desktop */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAppointments.map((appointment, index) => {
            const badge = getStatusBadge(appointment.status);
            const isScheduled = appointment.status.toLowerCase() === 'scheduled';
            const initials = getInitials(appointment.patientName);
            const avatarGrad = getAvatarGradient(appointment.appointmentId);

            return (
              <motion.div
                key={`doctor-today-apt-${appointment.appointmentId || 'apt'}-${index}`}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Top Row: Patient Info & Status Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Avatar with Initials */}
                      <div
                        className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${avatarGrad} text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0`}
                      >
                        {initials}
                      </div>

                      {/* Patient Name */}
                      <div className="min-w-0">
                        <h4 className="font-bold text-slate-900 text-sm sm:text-base truncate group-hover:text-teal-600 transition-colors">
                          {appointment.patientName}
                        </h4>
                        <span className="text-[11px] font-mono text-slate-400 block truncate">
                          ID: {appointment.patientAppUserId || `usr-${appointment.appointmentId}`}
                        </span>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${badge.bg} ${badge.text} ${badge.border}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                      {badge.label}
                    </span>
                  </div>

                  {/* Date & Time Slot Details */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2">
                    {/* Time Slot with Clock icon */}
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <Clock className="w-4 h-4 text-teal-600 shrink-0" />
                      <span className="font-semibold text-slate-900">
                        {appointment.timeSlot}
                      </span>
                    </div>

                    {/* Day of Week & Formatted Date with Calendar icon */}
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>
                        <strong className="text-slate-700 font-medium">
                          {appointment.dayOfWeek}
                        </strong>
                        , {formatDate(appointment.appointmentDate)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions: Prominent Start Consultation button for 'Scheduled' appointments */}
                <div className="mt-5 pt-3.5 border-t border-slate-100">
                  {isScheduled ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedAppointmentForRecords(appointment)}
                        className="py-2.5 px-3 rounded-xl text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98]"
                        title="View Patient Medical Records"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                        <span>Records</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartConsultationClick(appointment)}
                        className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md shadow-teal-600/20 hover:shadow-teal-600/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Stethoscope className="w-4 h-4" />
                        <span>Start Consultation</span>
                      </button>
                    </div>
                  ) : appointment.status.toLowerCase() === 'completed' ? (
                    <div className="space-y-2">
                      <div className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-500 bg-slate-50 border border-slate-200/60 flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Consultation Completed</span>
                      </div>

                      {appointment.hasPrescription === true ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedAppointmentForRecords(appointment)}
                            className="py-2 px-2.5 rounded-xl text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-all flex items-center justify-center gap-1 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98]"
                            title="Patient Medical Records"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewPrescriptionClick(appointment)}
                            className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98]"
                          >
                            <FileText className="w-3.5 h-3.5 text-teal-600" />
                            <span>View Prescription</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(appointment)}
                            disabled={downloadingIds[appointment.appointmentId]}
                            className="py-2 px-3 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                            title="Download PDF"
                          >
                            {downloadingIds[appointment.appointmentId] ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                            ) : (
                              <Download className="w-3.5 h-3.5 text-teal-600" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedAppointmentForRecords(appointment)}
                            className="py-2 px-3 rounded-xl text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98]"
                            title="View Patient Records"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                            <span>Records</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedAppointmentForWrite(appointment)}
                            className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98]"
                          >
                            <FilePlus className="w-3.5 h-3.5" />
                            <span>Write Prescription</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-rose-500 bg-rose-50/50 border border-rose-100 flex items-center justify-center gap-1.5">
                      <span>Appointment Cancelled</span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* 6. Pagination Controls */}
      {totalPages > 1 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Showing Page <span className="font-bold text-slate-800">{pageNumber}</span> of{' '}
            <span className="font-bold text-slate-800">{totalPages}</span> ({totalItems} total appointments)
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              disabled={pageNumber <= 1 || isLoading}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
              disabled={pageNumber >= totalPages || isLoading}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Write Prescription Modal */}
      {selectedAppointmentForWrite && (
        <WritePrescriptionModal
          isOpen={!!selectedAppointmentForWrite}
          onClose={() => setSelectedAppointmentForWrite(null)}
          appointmentId={selectedAppointmentForWrite.appointmentId}
          patientId={selectedAppointmentForWrite.patientId ?? extractIntegerPatientId(selectedAppointmentForWrite) ?? undefined}
          patientName={selectedAppointmentForWrite.patientName}
          doctorName={getStoredUserName('Dr. Doctor')}
          appointmentDate={selectedAppointmentForWrite.appointmentDate}
          authToken={authToken}
          onSuccess={(prescription) => {
            const targetId = selectedAppointmentForWrite.appointmentId;
            setPrescriptionsMap((prev) => ({
              ...prev,
              [targetId]: prescription,
            }));
            setAppointments((prev) =>
              prev.map((apt) =>
                apt.appointmentId === targetId ? { ...apt, hasPrescription: true } : apt
              )
            );
          }}
        />
      )}

      {/* View Prescription Modal */}
      {selectedAppointmentForView && (
        <ViewPrescriptionModal
          isOpen={!!selectedAppointmentForView}
          onClose={() => setSelectedAppointmentForView(null)}
          appointmentId={selectedAppointmentForView.appointmentId}
          patientName={selectedAppointmentForView.patientName}
          doctorName={getStoredUserName('Dr. Doctor')}
          appointmentDate={selectedAppointmentForView.appointmentDate}
          authToken={authToken}
          initialPrescription={prescriptionsMap[selectedAppointmentForView.appointmentId]}
        />
      )}

      {/* Patient Medical History Drawer */}
      {selectedAppointmentForRecords && (
        <PatientMedicalHistoryDrawer
          isOpen={!!selectedAppointmentForRecords}
          onClose={() => setSelectedAppointmentForRecords(null)}
          patientId={selectedAppointmentForRecords.patientId ?? extractIntegerPatientId(selectedAppointmentForRecords) ?? undefined}
          patientName={selectedAppointmentForRecords.patientName}
          appointmentId={selectedAppointmentForRecords.appointmentId}
          authToken={authToken}
        />
      )}
    </div>
  );
};
