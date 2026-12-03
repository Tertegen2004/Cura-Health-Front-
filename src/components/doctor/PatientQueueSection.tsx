import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar,
  Clock,
  User,
  Users,
  Search,
  RefreshCw,
  FileText,
  FilePlus,
  FileCheck2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Table as TableIcon,
  Stethoscope,
  FolderOpen,
  Filter,
  Download,
  CalendarDays,
  Sparkles,
  ArrowRight,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { PatientQueueItemDto } from '../../types/patientQueue';
import { fetchPatientQueueApi } from '../../services/patientQueueApi';
import { WritePrescriptionModal } from '../prescriptions/WritePrescriptionModal';
import { ViewPrescriptionModal } from '../prescriptions/ViewPrescriptionModal';
import { PatientMedicalHistoryDrawer } from './PatientMedicalHistoryDrawer';
import {
  PrescriptionDto,
  getStoredPrescription,
  downloadPrescriptionFile,
} from '../../services/prescriptionApi';
import { DoctorTodayAppointmentDto } from '../../types/doctorAppointment';
import { getStoredUserName } from '../../utils/tokenStorage';

interface PatientQueueSectionProps {
  authToken?: string | null;
  onStartConsultation?: (appointment: DoctorTodayAppointmentDto) => void;
  doctorName?: string;
}

export const PatientQueueSection: React.FC<PatientQueueSectionProps> = ({
  authToken,
  onStartConsultation,
  doctorName = 'Dr. Physician',
}) => {
  // Helper to format Date to YYYY-MM-DD
  const getTodayDateString = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // Requirement 6: Date picker state defaulting to today's date
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageSize] = useState<number>(50); // Requirement 1: pageSize=50

  // Queue Data State
  const [queue, setQueue] = useState<PatientQueueItemDto[]>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters & Layout State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Scheduled' | 'Completed' | 'Cancelled'>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  // Modal / Drawer Interactive State
  const [selectedForPrescribe, setSelectedForPrescribe] = useState<PatientQueueItemDto | null>(null);
  const [selectedForViewPrescription, setSelectedForViewPrescription] = useState<PatientQueueItemDto | null>(null);
  const [selectedForMedicalHistory, setSelectedForMedicalHistory] = useState<PatientQueueItemDto | null>(null);
  const [prescriptionsMap, setPrescriptionsMap] = useState<Record<number, PrescriptionDto | null>>({});

  /**
   * Requirement 1: Fetch data from GET /api/Doctor/patient-queue?date={selectedDate}&pageNumber=1&pageSize=50
   */
  const loadQueue = useCallback(
    async (date: string, page: number = 1, showRefreshIndicator: boolean = false) => {
      if (showRefreshIndicator) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const response = await fetchPatientQueueApi(date, page, pageSize, authToken);
        const records = response.data?.data || [];

        // Synchronize local prescriptions map
        const newMap: Record<number, PrescriptionDto | null> = {};
        records.forEach((item) => {
          const cached = getStoredPrescription(item.appointmentId);
          if (cached) {
            newMap[item.appointmentId] = cached;
          }
        });
        setPrescriptionsMap((prev) => ({ ...prev, ...newMap }));

        setQueue(records);
        setTotalItems(response.data?.totalItems || records.length);
      } catch (err: any) {
        console.error('Error loading patient queue:', err);
        setErrorMessage(err?.message || 'Failed to load patient queue for the selected date.');
        setQueue([]);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [pageSize, authToken]
  );

  // Load whenever selectedDate changes
  useEffect(() => {
    loadQueue(selectedDate, pageNumber);
  }, [selectedDate, pageNumber, loadQueue]);

  // Listen to prescription-updated events for instant UI synchronization
  useEffect(() => {
    const handlePrescriptionUpdated = (e: any) => {
      const { appointmentId, prescription } = e.detail || {};
      if (appointmentId) {
        setPrescriptionsMap((prev) => ({ ...prev, [appointmentId]: prescription }));
        setQueue((prev) =>
          prev.map((item) =>
            item.appointmentId === appointmentId
              ? { ...item, hasPrescription: true, status: 'Completed' }
              : item
          )
        );
      }
    };

    window.addEventListener('prescription-updated', handlePrescriptionUpdated);
    return () => {
      window.removeEventListener('prescription-updated', handlePrescriptionUpdated);
    };
  }, []);

  // Quick Date Navigation Helpers
  const shiftDateByDays = (days: number) => {
    const current = new Date(selectedDate);
    if (isNaN(current.getTime())) return;
    current.setDate(current.getDate() + days);
    const yyyy = current.getFullYear();
    const mm = String(current.getMonth() + 1).padStart(2, '0');
    const dd = String(current.getDate()).padStart(2, '0');
    setSelectedDate(`${yyyy}-${mm}-${dd}`);
  };

  const setDateToToday = () => {
    setSelectedDate(getTodayDateString());
  };

  const isTodaySelected = selectedDate === getTodayDateString();

  const formattedSelectedDateDisplay = useMemo(() => {
    try {
      const d = new Date(selectedDate);
      if (isNaN(d.getTime())) return selectedDate;
      return d.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  // Filtered Queue
  const filteredQueue = useMemo(() => {
    return queue.filter((item) => {
      // Status filter
      if (statusFilter !== 'ALL') {
        if (item.status.toLowerCase() !== statusFilter.toLowerCase()) {
          return false;
        }
      }

      // Search query (patient name, ID, timeSlot, clinic)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.patientName.toLowerCase().includes(q);
        const matchesId = String(item.patientId).includes(q) || String(item.appointmentId).includes(q);
        const matchesTime = item.timeSlot.toLowerCase().includes(q);
        const matchesClinic = item.clinicName?.toLowerCase().includes(q) || false;
        return matchesName || matchesId || matchesTime || matchesClinic;
      }

      return true;
    });
  }, [queue, statusFilter, searchQuery]);

  // Queue Statistics
  const stats = useMemo(() => {
    const total = queue.length;
    let scheduled = 0;
    let completed = 0;
    let cancelled = 0;
    let withPrescription = 0;

    queue.forEach((it) => {
      const st = it.status.toLowerCase();
      if (st === 'completed') completed++;
      else if (st === 'cancelled') cancelled++;
      else scheduled++;

      if (it.hasPrescription || prescriptionsMap[it.appointmentId]) {
        withPrescription++;
      }
    });

    return { total, scheduled, completed, cancelled, withPrescription };
  }, [queue, prescriptionsMap]);

  /**
   * Requirement 4: Colored badges/chips for status
   * Green for 'Completed', Red for 'Cancelled', Yellow/Amber for 'Scheduled'
   */
  const renderStatusBadge = (statusStr: string) => {
    const norm = statusStr.toLowerCase();
    if (norm === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Completed</span>
        </span>
      );
    }
    if (norm === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          <span>Cancelled</span>
        </span>
      );
    }
    // Default Scheduled / In-Progress (Yellow/Amber)
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>Scheduled</span>
      </span>
    );
  };

  /**
   * Requirement 5: Clear icon or label showing whether patient has a prescription (hasPrescription)
   */
  const renderPrescriptionBadge = (item: PatientQueueItemDto) => {
    const isPrescribed = item.hasPrescription || Boolean(prescriptionsMap[item.appointmentId]);

    if (isPrescribed) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedForViewPrescription(item);
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 transition-colors cursor-pointer group"
          title="Click to view issued prescription"
        >
          <FileCheck2 className="w-3.5 h-3.5 text-teal-600 group-hover:scale-110 transition-transform shrink-0" />
          <span>Prescribed</span>
        </button>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80">
        <PillIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>No Prescription</span>
      </span>
    );
  };

  // Convert queue item to DoctorTodayAppointmentDto for consultation chat modal
  const handleConsultationClick = (item: PatientQueueItemDto) => {
    if (onStartConsultation) {
      const aptDto: DoctorTodayAppointmentDto = {
        appointmentId: item.appointmentId,
        patientId: item.patientId,
        patientName: item.patientName,
        appUserId: item.appUserId || item.patientAppUserId || `usr-${item.patientId}`,
        patientAppUserId: item.appUserId || item.patientAppUserId || `usr-${item.patientId}`,
        appointmentDate: item.appointmentDate,
        dayOfWeek: item.dayOfWeek,
        timeSlot: item.timeSlot,
        status: item.status,
        clinicName: item.clinicName,
        hasPrescription: item.hasPrescription,
      };
      onStartConsultation(aptDto);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Hero with Date Filter Bar */}
      <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-teal-900/10 relative overflow-hidden">
        {/* Subtle decorative background watermarks */}
        <div className="absolute right-0 top-0 bottom-0 w-80 opacity-10 pointer-events-none flex items-center justify-end pr-8">
          <Users className="w-60 h-60 text-white" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-teal-100 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Real-Time Clinical Queue</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Patient Queue
            </h2>
            <p className="text-teal-100/90 text-xs sm:text-sm leading-relaxed">
              Track your scheduled appointments, clinical consultations, and prescription statuses
              for any selected clinical workday.
            </p>
          </div>

          {/* Requirement 6: Date Picker at the top */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/20 flex flex-col sm:flex-row items-center gap-3 shrink-0">
            {/* Previous Day Button */}
            <div className="flex items-center gap-1.5 w-full sm:w-auto justify-between sm:justify-start">
              <button
                type="button"
                onClick={() => shiftDateByDays(-1)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={setDateToToday}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isTodaySelected
                    ? 'bg-emerald-400 text-teal-950 shadow-xs'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => shiftDateByDays(1)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Native HTML5 Date Picker styled cleanly */}
            <div className="relative flex items-center bg-white rounded-xl px-3 py-1.5 text-slate-800 shadow-sm w-full sm:w-auto">
              <Calendar className="w-4 h-4 text-teal-600 mr-2 shrink-0 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs font-bold bg-transparent outline-none cursor-pointer text-slate-800 tracking-tight"
                aria-label="Filter patient queue by date"
              />
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={() => loadQueue(selectedDate, 1, true)}
              disabled={isRefreshing}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              title="Refresh Queue"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Top KPI Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-teal-200 font-semibold uppercase tracking-wider">
              Total in Queue
            </p>
            <p className="text-xl sm:text-2xl font-extrabold mt-0.5 tabular-nums">
              {stats.total}
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-amber-200 font-semibold uppercase tracking-wider">
              Scheduled
            </p>
            <p className="text-xl sm:text-2xl font-extrabold mt-0.5 text-amber-300 tabular-nums">
              {stats.scheduled}
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-emerald-200 font-semibold uppercase tracking-wider">
              Completed
            </p>
            <p className="text-xl sm:text-2xl font-extrabold mt-0.5 text-emerald-300 tabular-nums">
              {stats.completed}
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3 border border-white/10">
            <p className="text-[11px] text-teal-200 font-semibold uppercase tracking-wider">
              Prescriptions Issued
            </p>
            <p className="text-xl sm:text-2xl font-extrabold mt-0.5 text-cyan-200 tabular-nums">
              {stats.withPrescription}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Control Bar: Search, Status Filter Tabs, View Toggle */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient name, ID, or time slot..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 text-xs text-slate-800 placeholder-slate-400 outline-none transition-all font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Active Date Label & View Mode Controls */}
          <div className="flex items-center gap-3 justify-between md:justify-end">
            <div className="text-xs text-slate-500 font-medium hidden sm:flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/70">
              <CalendarDays className="w-3.5 h-3.5 text-teal-600" />
              <span>{formattedSelectedDateDisplay}</span>
            </div>

            {/* Requirement 3: Toggle between Data Table and Card Grid */}
            <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 border border-slate-200/60">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Data Table View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Responsive Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Status Filter Segmented Controls */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
          {[
            { id: 'ALL', label: 'All Patients', count: stats.total },
            { id: 'Scheduled', label: 'Scheduled', count: stats.scheduled },
            { id: 'Completed', label: 'Completed', count: stats.completed },
            { id: 'Cancelled', label: 'Cancelled', count: stats.cancelled },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Message if any */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => loadQueue(selectedDate, 1)}
            className="font-bold underline hover:text-rose-900 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3. Main Queue Content: Loading, Empty, or Populated (Table or Grid) */}
      {isLoading ? (
        /* Loading Skeleton */
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4">
          <div className="h-4 bg-slate-200 rounded-md w-48 animate-pulse" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 animate-pulse flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-slate-200" />
                  <div className="space-y-2">
                    <div className="h-4 bg-slate-200 rounded-md w-36" />
                    <div className="h-3 bg-slate-100 rounded-md w-24" />
                  </div>
                </div>
                <div className="h-7 bg-slate-200 rounded-full w-24" />
                <div className="h-8 bg-slate-200 rounded-xl w-32" />
              </div>
            ))}
          </div>
        </div>
      ) : filteredQueue.length === 0 ? (
        /* Empty Queue State */
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 sm:p-16 text-center flex flex-col items-center justify-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center shadow-inner">
            <CalendarDays className="w-8 h-8" />
          </div>
          <div className="max-w-md space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {searchQuery || statusFilter !== 'ALL'
                ? 'No matching patients found'
                : 'No patients in queue for this date'}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {searchQuery || statusFilter !== 'ALL'
                ? 'Try clearing the search query or status filter tabs.'
                : `There are currently no patients booked for ${formattedSelectedDateDisplay}. You can check other clinical dates or return to today.`}
            </p>
          </div>
          <div className="flex items-center gap-2 pt-2">
            {!isTodaySelected && (
              <button
                type="button"
                onClick={setDateToToday}
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                Switch to Today
              </button>
            )}
            {(searchQuery || statusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'table' ? (
        /* Requirement 3: Clean Modern Data Table */
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 uppercase tracking-wider text-[10px] font-bold text-slate-400">
                <tr>
                  <th className="px-6 py-4">Patient</th>
                  <th className="px-6 py-4">Time Slot</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Prescription</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredQueue.map((item, index) => {
                  const isCompleted = item.status.toLowerCase() === 'completed';
                  const isCancelled = item.status.toLowerCase() === 'cancelled';
                  const hasRx = item.hasPrescription || Boolean(prescriptionsMap[item.appointmentId]);

                  return (
                    <tr
                      key={`queue-row-${item.appointmentId || '0'}-${item.patientId || '0'}-${index}`}
                      className="hover:bg-teal-50/20 transition-colors group"
                    >
                      {/* Patient Name & Details */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white transition-colors flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                            {item.patientName
                              .split(' ')
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join('')
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 group-hover:text-teal-700 transition-colors text-xs leading-snug truncate max-w-xs sm:max-w-sm">
                              {item.patientName}
                            </h4>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5 font-mono">
                              Patient #{item.patientId} • Apt #{item.appointmentId}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Time Slot & Day */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="space-y-0.5">
                          <p className="font-bold text-slate-800 tabular-nums flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                            <span>{item.timeSlot}</span>
                          </p>
                          <p className="text-[11px] text-slate-400 pl-5">
                            {item.dayOfWeek}
                          </p>
                        </div>
                      </td>

                      {/* Requirement 4: Colored Status Indicator Badge */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderStatusBadge(item.status)}
                      </td>

                      {/* Requirement 5: Clear Prescription Label / Badge */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderPrescriptionBadge(item)}
                      </td>

                      {/* Action Buttons */}
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-2">
                          {/* View Medical History / Patient Records */}
                          <button
                            type="button"
                            onClick={() => setSelectedForMedicalHistory(item)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                            title="View patient medical records & history"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                            <span className="hidden sm:inline">Records</span>
                          </button>

                          {/* Write or View Prescription */}
                          {hasRx ? (
                            <button
                              type="button"
                              onClick={() => setSelectedForViewPrescription(item)}
                              className="px-2.5 py-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                              title="View official prescription"
                            >
                              <FileText className="w-3.5 h-3.5 text-teal-600" />
                              <span className="hidden sm:inline">Rx File</span>
                            </button>
                          ) : !isCancelled ? (
                            <button
                              type="button"
                              onClick={() => setSelectedForPrescribe(item)}
                              className="px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                              title="Write prescription"
                            >
                              <FilePlus className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Write Rx</span>
                            </button>
                          ) : null}

                          {/* Start Consultation button if scheduled */}
                          {!isCompleted && !isCancelled && onStartConsultation && (
                            <button
                              type="button"
                              onClick={() => handleConsultationClick(item)}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                              title="Start consultation"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Consult</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table Footer info */}
          <div className="p-4 px-6 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-800">{filteredQueue.length}</strong> of{' '}
              <strong className="text-slate-800">{totalItems}</strong> scheduled patients
            </span>
            <span className="font-semibold text-teal-700">
              {formattedSelectedDateDisplay}
            </span>
          </div>
        </div>
      ) : (
        /* Requirement 3: Responsive Grid of Patient Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filteredQueue.map((item, index) => {
              const isCompleted = item.status.toLowerCase() === 'completed';
              const isCancelled = item.status.toLowerCase() === 'cancelled';
              const hasRx = item.hasPrescription || Boolean(prescriptionsMap[item.appointmentId]);

              return (
                <motion.div
                  key={`queue-card-${item.appointmentId || '0'}-${item.patientId || '0'}-${index}`}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-3xl p-5 border border-slate-200/90 hover:border-teal-400 hover:shadow-lg hover:shadow-teal-600/5 transition-all group flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Top Row: Status Badge & Time */}
                    <div className="flex items-center justify-between gap-2">
                      {renderStatusBadge(item.status)}
                      <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-teal-600" />
                        {item.timeSlot}
                      </span>
                    </div>

                    {/* Patient Info */}
                    <div className="flex items-start gap-3 pt-1">
                      <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-700 group-hover:bg-teal-600 group-hover:text-white transition-colors flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                        {item.patientName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-teal-700 transition-colors truncate">
                          {item.patientName}
                        </h4>
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                          Patient #{item.patientId} • Apt #{item.appointmentId}
                        </p>
                        {item.clinicName && (
                          <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                            {item.clinicName}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Prescription status indicator row */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 font-medium">Prescription</span>
                      {renderPrescriptionBadge(item)}
                    </div>

                    {/* Clinical notes excerpt if any */}
                    {item.notes && (
                      <p className="text-xs text-slate-600 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100 line-clamp-2 leading-relaxed">
                        {item.notes}
                      </p>
                    )}
                  </div>

                  {/* Bottom Action Buttons */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedForMedicalHistory(item)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      title="View Patient Records"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                      <span>History</span>
                    </button>

                    <div className="flex items-center gap-2">
                      {hasRx ? (
                        <button
                          type="button"
                          onClick={() => setSelectedForViewPrescription(item)}
                          className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                        >
                          <FileText className="w-3.5 h-3.5 text-teal-600" />
                          <span>View Rx</span>
                        </button>
                      ) : !isCancelled ? (
                        <button
                          type="button"
                          onClick={() => setSelectedForPrescribe(item)}
                          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                        >
                          <FilePlus className="w-3.5 h-3.5" />
                          <span>Write Rx</span>
                        </button>
                      ) : null}

                      {!isCompleted && !isCancelled && onStartConsultation && (
                        <button
                          type="button"
                          onClick={() => handleConsultationClick(item)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Consult</span>
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* 4. Modals and Drawers */}

      {/* Write Prescription Modal */}
      {selectedForPrescribe && (
        <WritePrescriptionModal
          isOpen={!!selectedForPrescribe}
          onClose={() => setSelectedForPrescribe(null)}
          appointmentId={selectedForPrescribe.appointmentId}
          patientId={selectedForPrescribe.patientId}
          patientName={selectedForPrescribe.patientName}
          doctorName={doctorName}
          clinicName={selectedForPrescribe.clinicName || 'CuraHealth Clinic'}
          appointmentDate={selectedForPrescribe.appointmentDate}
          authToken={authToken}
          onSuccess={(created) => {
            // Update queue item locally
            setPrescriptionsMap((prev) => ({
              ...prev,
              [selectedForPrescribe.appointmentId]: created,
            }));
            setQueue((prev) =>
              prev.map((it) =>
                it.appointmentId === selectedForPrescribe.appointmentId
                  ? { ...it, hasPrescription: true, status: 'Completed' }
                  : it
              )
            );
            setSelectedForPrescribe(null);
          }}
        />
      )}

      {/* View Prescription Modal */}
      {selectedForViewPrescription && (
        <ViewPrescriptionModal
          isOpen={!!selectedForViewPrescription}
          onClose={() => setSelectedForViewPrescription(null)}
          appointmentId={selectedForViewPrescription.appointmentId}
          patientName={selectedForViewPrescription.patientName}
          doctorName={doctorName}
          appointmentDate={selectedForViewPrescription.appointmentDate}
          authToken={authToken}
          initialPrescription={
            prescriptionsMap[selectedForViewPrescription.appointmentId] ||
            getStoredPrescription(selectedForViewPrescription.appointmentId)
          }
        />
      )}

      {/* Patient Medical History Drawer */}
      {selectedForMedicalHistory && (
        <PatientMedicalHistoryDrawer
          isOpen={!!selectedForMedicalHistory}
          onClose={() => setSelectedForMedicalHistory(null)}
          patientId={selectedForMedicalHistory.patientId}
          patientName={selectedForMedicalHistory.patientName}
          appointmentId={selectedForMedicalHistory.appointmentId}
          authToken={authToken}
        />
      )}
    </div>
  );
};

// Helper SVG Icon for Pill without conflicting imports
const PillIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
    <path d="m8.5 8.5 7 7" />
  </svg>
);
