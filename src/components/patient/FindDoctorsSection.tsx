import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search,
  Filter,
  RefreshCw,
  HeartPulse,
  ChevronLeft,
  ChevronRight,
  UserX,
  Stethoscope,
  Sparkles,
  SlidersHorizontal,
  X,
  CalendarCheck,
} from 'lucide-react';
import { DoctorItem, DoctorClinic, DoctorSchedule } from '../../types/patientDashboard';
import { DoctorCard } from './DoctorCard';
import { BookAppointmentModal } from './BookAppointmentModal';
import { ActiveAppointmentAlertModal } from './ActiveAppointmentAlertModal';
import {
  AppointmentDto,
  getConsolidatedAppointments,
  hasActiveAppointmentForClinic,
  appointmentsService,
} from '../../services/appointmentsService';
import { showActiveAppointmentAlert } from '../../utils/appointmentAlerts';

interface FindDoctorsSectionProps {
  doctors: DoctorItem[];
  isLoading: boolean;
  pageNumber: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onRefresh: () => void;
  onBookSuccess?: (msg: string) => void;
  onNavigateMyAppointments?: () => void;
  patientAppointments?: AppointmentDto[];
}

export const FindDoctorsSection: React.FC<FindDoctorsSectionProps> = ({
  doctors,
  isLoading,
  pageNumber,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onRefresh,
  onBookSuccess,
  onNavigateMyAppointments,
  patientAppointments,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>('All');

  // Track appointments to evaluate active bookings per clinic in real-time
  const [localAppointments, setLocalAppointments] = useState<AppointmentDto[]>(() =>
    patientAppointments && patientAppointments.length > 0
      ? patientAppointments
      : getConsolidatedAppointments()
  );

  // State Invalidation: Re-fetch patient's appointments data directly from backend on mount
  // so it correctly reads "Completed" status and allows new bookings immediately
  useEffect(() => {
    const sub = appointmentsService.getMyAppointments(1, 100).subscribe({
      next: (res) => {
        if (res && Array.isArray(res.data)) {
          setLocalAppointments(res.data);
          try {
            localStorage.setItem('curahealth_patient_appointments', JSON.stringify(res.data));
          } catch {
            // ignore
          }
          window.dispatchEvent(new CustomEvent('appointments-updated', { detail: res.data }));
        }
      },
      error: (err) => {
        console.warn('[FindDoctorsSection] Could not re-fetch appointments from backend:', err);
        setLocalAppointments(getConsolidatedAppointments());
      },
    });

    return () => sub.unsubscribe();
  }, []);

  useEffect(() => {
    if (patientAppointments && patientAppointments.length > 0) {
      setLocalAppointments(patientAppointments);
    }
  }, [patientAppointments]);

  // Sync when appointments change across the app
  useEffect(() => {
    const handleSync = (e?: Event) => {
      const customEvent = e as CustomEvent<AppointmentDto[]>;
      if (customEvent?.detail && Array.isArray(customEvent.detail)) {
        setLocalAppointments(customEvent.detail);
      } else {
        setLocalAppointments(getConsolidatedAppointments());
      }
    };
    window.addEventListener('appointments-updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('appointments-updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const isClinicActive = useCallback(
    (clinicId: number, clinicName: string) => {
      return hasActiveAppointmentForClinic(clinicId, clinicName, localAppointments);
    },
    [localAppointments]
  );

  // Booking Modal State
  const [selectedDoctorForBooking, setSelectedDoctorForBooking] = useState<DoctorItem | null>(null);
  const [selectedClinicForBooking, setSelectedClinicForBooking] = useState<DoctorClinic | null>(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

  // Extract unique specializations for quick filter tabs
  const specializations = useMemo(() => {
    const specs = new Set<string>();
    doctors.forEach((d) => {
      if (d.specialization) specs.add(d.specialization);
    });
    return ['All', ...Array.from(specs)];
  }, [doctors]);

  // Client-side filtering by name or specialization
  const filteredDoctors = useMemo(() => {
    return doctors.filter((doc) => {
      const matchesSearch =
        searchTerm.trim() === '' ||
        doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doc.specialization.toLowerCase().includes(searchTerm.toLowerCase()) ||
        doc.clinics?.some((c) =>
          c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          c.address.toLowerCase().includes(searchTerm.toLowerCase())
        );

      const matchesSpec =
        selectedSpecialization === 'All' ||
        doc.specialization.toLowerCase() === selectedSpecialization.toLowerCase();

      return matchesSearch && matchesSpec;
    });
  }, [doctors, searchTerm, selectedSpecialization]);

  const handleOpenBooking = (doc: DoctorItem, clinic: DoctorClinic) => {
    // 1. Intercept flow: Check if patient already has an active (Scheduled) appointment for this clinicId
    if (hasActiveAppointmentForClinic(clinic.id, clinic.name, localAppointments)) {
      // 2. Prevent navigation to booking/payment flow
      // 3. Display user-friendly, elegant SweetAlert2 notification
      showActiveAppointmentAlert(clinic.name, onNavigateMyAppointments);
      return;
    }

    setSelectedDoctorForBooking(doc);
    setSelectedClinicForBooking(clinic);
    setIsBookingModalOpen(true);
  };

  const handleBookingConfirmed = (details: {
    doctorName: string;
    clinicName: string;
    schedule: DoctorSchedule;
    date: string;
    AppointmentDate?: string;
    notes?: string;
  }) => {
    if (onBookSuccess) {
      const bookedDate = details.AppointmentDate || details.date;
      onBookSuccess(
        `Appointment booked with Dr. ${details.doctorName} at ${details.clinicName} on ${bookedDate} (${details.schedule.day} ${details.schedule.startTime})!`
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-sky-600">
              Verified Medical Directory
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
            Find Doctors & Book Clinics
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Explore trusted medical specialists, browse operating clinic locations, and reserve your appointment slot.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="self-start md:self-auto px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
          title="Refresh doctors directory"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 1. Search Bar & Specialization Filter Chips */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-3.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search doctors by name, specialization, or clinic location..."
            className="w-full pl-11 pr-10 py-3 bg-slate-50 hover:bg-slate-100/60 focus:bg-white border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Quick Specialization Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar">
          <span className="text-xs font-bold text-slate-400 shrink-0 flex items-center gap-1 pl-1">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Specialty:
          </span>
          {specializations.map((spec) => {
            const isSelected = selectedSpecialization === spec;
            return (
              <button
                key={spec}
                type="button"
                onClick={() => setSelectedSpecialization(spec)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-sky-600 text-white shadow-xs shadow-sky-600/30'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                }`}
              >
                {spec}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Doctor Cards Grid & Loading Skeleton */}
      {isLoading ? (
        /* Modern Loading Skeleton */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-3xl border border-slate-200/80 p-6 animate-pulse space-y-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
              <div className="h-24 bg-slate-100 rounded-2xl" />
              <div className="h-10 bg-slate-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredDoctors.length > 0 ? (
        /* 2. Grid Layout: Responsive CSS Grid (1 col mobile, 2 or 3 desktop) with items-start */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
          {filteredDoctors.map((doctor) => (
            <DoctorCard
              key={doctor.id}
              doctor={doctor}
              onBookClinic={handleOpenBooking}
              isClinicActive={isClinicActive}
            />
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center flex flex-col items-center justify-center max-w-lg mx-auto shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
            <UserX className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 tracking-tight">
            No doctors found
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm">
            {searchTerm
              ? `No medical specialists match "${searchTerm}". Try adjusting your keywords or clearing the filter.`
              : 'There are currently no doctors registered in the system.'}
          </p>
          {(searchTerm || selectedSpecialization !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedSpecialization('All');
              }}
              className="mt-4 px-4 py-2 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {/* 4. Pagination: Previous/Next buttons matching backend pagination data */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <span className="text-slate-500 font-medium">
          Showing <span className="font-bold text-slate-800">{filteredDoctors.length}</span> of{' '}
          <span className="font-bold text-slate-800">{totalItems}</span> doctors • Page{' '}
          <span className="font-bold text-slate-800">{pageNumber}</span> of{' '}
          <span className="font-bold text-slate-800">{totalPages || 1}</span>
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pageNumber <= 1 || isLoading}
            onClick={() => onPageChange(pageNumber - 1)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          <span className="px-3 py-1 rounded-lg bg-sky-50 text-sky-700 font-bold border border-sky-200">
            {pageNumber}
          </span>

          <button
            type="button"
            disabled={pageNumber >= totalPages || isLoading}
            onClick={() => onPageChange(pageNumber + 1)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Booking Appointment Modal */}
      <BookAppointmentModal
        isOpen={isBookingModalOpen}
        doctor={selectedDoctorForBooking}
        clinic={selectedClinicForBooking}
        onClose={() => setIsBookingModalOpen(false)}
        onConfirm={handleBookingConfirmed}
        onNavigateMyAppointments={onNavigateMyAppointments}
        patientAppointments={localAppointments}
      />

      {/* Active Appointment Alert Warning Modal */}
      <ActiveAppointmentAlertModal onNavigateMyAppointments={onNavigateMyAppointments} />
    </div>
  );
};
