import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2,
  MapPin,
  Phone,
  DollarSign,
  Calendar,
  Clock,
  Plus,
  Trash2,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Edit3,
} from 'lucide-react';
import {
  ClinicItem,
  CreateClinicPayload,
  CreateClinicScheduleDto,
} from '../../types/clinic';
import { updateClinicApi, UpdateClinicResult } from '../../services/clinicApi';
import { ScheduleConflictModal } from './ScheduleConflictModal';

interface EditClinicModalProps {
  isOpen: boolean;
  clinic: ClinicItem | null;
  onClose: () => void;
  onSuccess: (updatedClinic: ClinicItem, message: string) => void;
  authToken?: string | null;
}

interface ScheduleRowState {
  id: string;
  dayOfWeek: number; // 0 to 6
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
}

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

function dayNameToNumber(dayName?: string): number {
  if (!dayName) return 1; // Default Monday
  const lower = dayName.toLowerCase().trim();
  switch (lower) {
    case 'sunday':
    case '0':
      return 0;
    case 'monday':
    case '1':
      return 1;
    case 'tuesday':
    case '2':
      return 2;
    case 'wednesday':
    case '3':
      return 3;
    case 'thursday':
    case '4':
      return 4;
    case 'friday':
    case '5':
      return 5;
    case 'saturday':
    case '6':
      return 6;
    default:
      return 1;
  }
}

function normalizeTimeForInput(timeStr?: string): string {
  if (!timeStr) return '09:00';
  const parts = timeStr.split(':');
  if (parts.length >= 2) {
    const hh = parts[0].padStart(2, '0');
    const mm = parts[1].padStart(2, '0');
    return `${hh}:${mm}`;
  }
  return timeStr;
}

export const EditClinicModal: React.FC<EditClinicModalProps> = ({
  isOpen,
  clinic,
  onClose,
  onSuccess,
  authToken,
}) => {
  // Form Fields
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [price, setPrice] = useState('');
  const [schedules, setSchedules] = useState<ScheduleRowState[]>([]);

  // Touched state for validations
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Submission & API state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // 409 Schedule Conflict Error State (Alert Modal Popup)
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);
  const [conflictErrorDetail, setConflictErrorDetail] = useState('');

  // Pre-fill form whenever clinic changes or modal opens
  useEffect(() => {
    if (clinic && isOpen) {
      setName(clinic.name || '');
      setAddress(clinic.address || '');
      const phone = clinic['phone number'] || clinic.phoneNumber || '';
      setPhoneNumber(phone);
      setPrice(clinic.price !== undefined ? String(clinic.price) : '');

      // Iterate over clinic's existing schedules and push a schedule row for each one
      if (Array.isArray(clinic.schedules) && clinic.schedules.length > 0) {
        const rows: ScheduleRowState[] = clinic.schedules.map((s, idx) => ({
          id: `sched-${idx}-${Date.now()}`,
          dayOfWeek: dayNameToNumber(s.dayOfWeek),
          startTime: normalizeTimeForInput(s.startTime),
          endTime: normalizeTimeForInput(s.endTime),
        }));
        setSchedules(rows);
      } else {
        setSchedules([
          {
            id: `sched-${Date.now()}`,
            dayOfWeek: 1, // Monday
            startTime: '10:00',
            endTime: '14:00',
          },
        ]);
      }

      setTouched({});
      setApiError(null);
      setIsConflictModalOpen(false);
      setConflictErrorDetail('');
    }
  }, [clinic, isOpen]);

  // Validation Logic
  const validate = () => {
    const errors: Record<string, string> = {};

    // 1. Name required
    if (!name.trim()) {
      errors.name = 'Clinic name is required';
    } else if (name.trim().length < 3) {
      errors.name = 'Clinic name must be at least 3 characters';
    }

    // 2. Address required
    if (!address.trim()) {
      errors.address = 'Clinic address is required';
    } else if (address.trim().length < 5) {
      errors.address = 'Please provide a valid full clinic address';
    }

    // 3. Phone Number required & basic valid format
    const phoneRegex = /^[\d\s+\-().]{7,20}$/;
    if (!phoneNumber.trim()) {
      errors.phoneNumber = 'Phone number is required';
    } else if (!phoneRegex.test(phoneNumber.trim())) {
      errors.phoneNumber = 'Enter a valid phone number format (e.g. 01012345678 or +20...)';
    }

    // 4. Price required and must be >= 0 (as specified in prompt: "Price must be >= 0")
    if (price === '' || price === null || price === undefined) {
      errors.price = 'Consultation price is required';
    } else {
      const numPrice = parseFloat(price);
      if (isNaN(numPrice) || numPrice < 0) {
        errors.price = 'Price must be greater than or equal to 0';
      }
    }

    // 5. Schedules validation
    if (schedules.length === 0) {
      errors.schedules = 'At least one operating schedule is required';
    } else {
      schedules.forEach((sched) => {
        if (!sched.startTime) {
          errors[`schedule_${sched.id}_start`] = 'Start time is required';
        }
        if (!sched.endTime) {
          errors[`schedule_${sched.id}_end`] = 'End time is required';
        }

        if (sched.startTime && sched.endTime) {
          const [startH, startM] = sched.startTime.split(':').map(Number);
          const [endH, endM] = sched.endTime.split(':').map(Number);
          const startMinutes = startH * 60 + startM;
          const endMinutes = endH * 60 + endM;

          if (startMinutes >= endMinutes) {
            errors[`schedule_${sched.id}_time`] = 'Start time must be before end time';
          }
        }
      });
    }

    return errors;
  };

  const validationErrors = validate();
  const isFormValid = Object.keys(validationErrors).length === 0;

  // Schedules management
  const handleAddSchedule = () => {
    const existingDays = schedules.map((s) => s.dayOfWeek);
    let nextDay = 0;
    for (let i = 0; i < 7; i++) {
      if (!existingDays.includes(i)) {
        nextDay = i;
        break;
      }
    }

    const newRow: ScheduleRowState = {
      id: `sched-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      dayOfWeek: nextDay,
      startTime: '10:00',
      endTime: '16:00',
    };
    setSchedules([...schedules, newRow]);
  };

  const handleRemoveSchedule = (id: string) => {
    if (schedules.length <= 1) return;
    setSchedules(schedules.filter((s) => s.id !== id));
  };

  const handleUpdateSchedule = (
    id: string,
    field: keyof ScheduleRowState,
    val: any
  ) => {
    setSchedules(
      schedules.map((s) => (s.id === id ? { ...s, [field]: val } : s))
    );
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinic) return;

    // Mark all fields as touched
    const allTouched: Record<string, boolean> = {
      name: true,
      address: true,
      phoneNumber: true,
      price: true,
    };
    schedules.forEach((s) => {
      allTouched[`schedule_${s.id}_start`] = true;
      allTouched[`schedule_${s.id}_end`] = true;
    });
    setTouched(allTouched);

    if (!isFormValid) {
      return;
    }

    setIsSubmitting(true);
    setApiError(null);
    setIsConflictModalOpen(false);

    // Format schedule times to "HH:mm:ss"
    const formattedSchedules: CreateClinicScheduleDto[] = schedules.map((s) => ({
      dayOfWeek: s.dayOfWeek,
      startTime: s.startTime.length === 5 ? `${s.startTime}:00` : s.startTime,
      endTime: s.endTime.length === 5 ? `${s.endTime}:00` : s.endTime,
    }));

    // Payload: matches Create form (name, address, phoneNumber, price, schedules).
    // Do NOT send id or doctorId in the body.
    const payload: CreateClinicPayload = {
      name: name.trim(),
      address: address.trim(),
      phoneNumber: phoneNumber.trim(),
      price: parseFloat(price),
      schedules: formattedSchedules,
    };

    try {
      const result: UpdateClinicResult = await updateClinicApi(
        clinic.id,
        payload,
        authToken || undefined
      );

      if (result.success) {
        setIsSubmitting(false);
        const updatedClinicData: ClinicItem = result.data || {
          ...clinic,
          name: payload.name,
          address: payload.address,
          phoneNumber: payload.phoneNumber,
          'phone number': payload.phoneNumber,
          price: payload.price,
          schedules: formattedSchedules.map((s) => ({
            dayOfWeek: DAYS_OF_WEEK.find((d) => d.value === s.dayOfWeek)?.label || 'Monday',
            startTime: s.startTime,
            endTime: s.endTime,
          })),
        };

        onClose();
        onSuccess(
          updatedClinicData,
          result.message || `Clinic "${payload.name}" updated successfully!`
        );
      } else {
        setIsSubmitting(false);
        if (result.status === 409) {
          const conflictMsg =
            result.rawError?.detail ||
            result.error ||
            'Time overlap detected! You already have a clinic operating during one or more of these time slots.';
          setConflictErrorDetail(conflictMsg);
          setIsConflictModalOpen(true);
          setApiError(null);
        } else {
          setApiError(
            result.error || 'Failed to update clinic. Please check your inputs and try again.'
          );
        }
      }
    } catch (err: any) {
      setIsSubmitting(false);

      // Error Handling (409 Conflict):
      // When the PUT request returns a 409 status, extract err.error.detail
      // and trigger the EXACT same "Schedule Conflict" Alert Modal (Popup overlay)
      if (err?.status === 409) {
        const detailMessage =
          err?.error?.detail ||
          'Time overlap detected! You already have a clinic operating during one or more of these time slots.';
        setConflictErrorDetail(detailMessage);
        setIsConflictModalOpen(true);
        setApiError(null);
      } else {
        const fallbackMsg =
          err?.error?.detail ||
          err?.error?.message ||
          err?.message ||
          'An unexpected error occurred while updating the clinic.';
        setApiError(fallbackMsg);
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && clinic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={!isSubmitting ? onClose : undefined}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm cursor-pointer"
            aria-hidden="true"
          />

          {/* Modal Dialog Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', damping: 25, stiffness: 320 }}
            className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-10 my-8"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-clinic-title"
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-700 via-indigo-600 to-teal-600 p-6 sm:p-7 text-white relative">
              <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 rounded-full bg-white/10 blur-xl pointer-events-none" />

              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white border border-white/20 shadow-sm">
                    <Edit3 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3
                        id="edit-clinic-title"
                        className="text-xl sm:text-2xl font-black tracking-tight"
                      >
                        Edit Clinic
                      </h3>
                      <span className="text-[11px] font-bold uppercase tracking-wider bg-white/20 text-white px-2 py-0.5 rounded-full border border-white/20">
                        ID #{clinic.id}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                      Update branch details, consultation fees, and weekly schedule hours.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Close dialog"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Endpoint indication */}
              <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-blue-100/90 font-mono">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-200" />
                  PUT /api/clinics/{clinic.id}
                </span>
                <span className="text-blue-200 font-sans">
                  Bearer Token Auth • No id/doctorId in Body
                </span>
              </div>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-6">
              {/* General API Error Notification */}
              {apiError && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3 text-xs sm:text-sm">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold">Error updating clinic</p>
                    <p className="text-rose-700 mt-0.5">{apiError}</p>
                  </div>
                </div>
              )}

              {/* Section 1: Main Clinic Details */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <span>Branch Information</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Clinic Name */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Clinic Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setTouched((prev) => ({ ...prev, name: true }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, name: true }))
                        }
                        placeholder="e.g. Al-Shifa Specialized Clinic"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.name && validationErrors.name
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
                        }`}
                      />
                    </div>
                    {touched.name && validationErrors.name && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.name}
                      </p>
                    )}
                  </div>

                  {/* Clinic Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => {
                          setAddress(e.target.value);
                          setTouched((prev) => ({ ...prev, address: true }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, address: true }))
                        }
                        placeholder="e.g. 123 El-Tahrir St, Dokki, Giza"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.address && validationErrors.address
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
                        }`}
                      />
                    </div>
                    {touched.address && validationErrors.address && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.address}
                      </p>
                    )}
                  </div>

                  {/* Phone Number */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value);
                          setTouched((prev) => ({ ...prev, phoneNumber: true }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, phoneNumber: true }))
                        }
                        placeholder="e.g. 01012345678"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.phoneNumber && validationErrors.phoneNumber
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
                        }`}
                      />
                    </div>
                    {touched.phoneNumber && validationErrors.phoneNumber && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.phoneNumber}
                      </p>
                    )}
                  </div>

                  {/* Consultation Price */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Consultation Price (EGP){' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <DollarSign className="w-4 h-4" />
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={price}
                        onChange={(e) => {
                          setPrice(e.target.value);
                          setTouched((prev) => ({ ...prev, price: true }));
                        }}
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, price: true }))
                        }
                        placeholder="e.g. 250"
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                          touched.price && validationErrors.price
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20 bg-rose-50/20'
                            : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
                        }`}
                      />
                    </div>
                    {touched.price && validationErrors.price && (
                      <p className="text-[11px] font-semibold text-rose-500 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {validationErrors.price}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Dynamic Schedules List */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      <span>Weekly Clinic Schedules</span>
                      <span className="text-rose-500">*</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Add, adjust, or remove consultation time slots for this clinic.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddSchedule}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Add Schedule Day</span>
                  </button>
                </div>

                {/* Schedules Rows */}
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {schedules.map((sched) => {
                    const rowTimeError =
                      validationErrors[`schedule_${sched.id}_time`];
                    const rowStartError =
                      touched[`schedule_${sched.id}_start`] &&
                      validationErrors[`schedule_${sched.id}_start`];
                    const rowEndError =
                      touched[`schedule_${sched.id}_end`] &&
                      validationErrors[`schedule_${sched.id}_end`];

                    return (
                      <motion.div
                        key={sched.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        className={`p-3 rounded-2xl border transition-all ${
                          rowTimeError
                            ? 'bg-rose-50/30 border-rose-200'
                            : 'bg-slate-50/80 border-slate-200/80'
                        }`}
                      >
                        <div className="grid grid-cols-12 gap-2.5 items-center">
                          {/* Day Of Week Dropdown */}
                          <div className="col-span-12 sm:col-span-4">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Day of Week
                            </label>
                            <select
                              value={sched.dayOfWeek}
                              onChange={(e) =>
                                handleUpdateSchedule(
                                  sched.id,
                                  'dayOfWeek',
                                  parseInt(e.target.value, 10)
                                )
                              }
                              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                            >
                              {DAYS_OF_WEEK.map((d) => (
                                <option key={d.value} value={d.value}>
                                  {d.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Start Time */}
                          <div className="col-span-5 sm:col-span-3">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Start Time
                            </label>
                            <input
                              type="time"
                              value={sched.startTime}
                              onChange={(e) => {
                                handleUpdateSchedule(
                                  sched.id,
                                  'startTime',
                                  e.target.value
                                );
                                setTouched((prev) => ({
                                  ...prev,
                                  [`schedule_${sched.id}_start`]: true,
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                          </div>

                          {/* End Time */}
                          <div className="col-span-5 sm:col-span-3">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              End Time
                            </label>
                            <input
                              type="time"
                              value={sched.endTime}
                              onChange={(e) => {
                                handleUpdateSchedule(
                                  sched.id,
                                  'endTime',
                                  e.target.value
                                );
                                setTouched((prev) => ({
                                  ...prev,
                                  [`schedule_${sched.id}_end`]: true,
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                          </div>

                          {/* Delete row button */}
                          <div className="col-span-2 sm:col-span-2 flex items-center justify-end sm:pt-4">
                            <button
                              type="button"
                              disabled={schedules.length <= 1}
                              onClick={() => handleRemoveSchedule(sched.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                              title={
                                schedules.length <= 1
                                  ? 'Minimum 1 schedule required'
                                  : 'Remove this schedule'
                              }
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Error notice for this schedule row */}
                        {(rowTimeError || rowStartError || rowEndError) && (
                          <div className="mt-1.5 text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>
                              {rowTimeError || rowStartError || rowEndError}
                            </span>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer Controls */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">

                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                {/* Submit Button: Show a loading spinner inside the "Save Changes" button while pending */}
                <button
                  type="submit"
                  disabled={isSubmitting || !isFormValid}
                  className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:from-blue-700 hover:to-teal-700 shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* 409 Schedule Conflict Custom Tailwind CSS Alert Modal */}
      <ScheduleConflictModal
        isOpen={isConflictModalOpen}
        message={conflictErrorDetail}
        onClose={() => setIsConflictModalOpen(false)}
      />
    </AnimatePresence>
  );
};
