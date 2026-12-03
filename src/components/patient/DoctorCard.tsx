import React from 'react';
import {
  MapPin,
  Calendar,
  CalendarClock,
  Clock,
  Building2,
  DollarSign,
  HeartPulse,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { DoctorItem, DoctorClinic } from '../../types/patientDashboard';

interface DoctorCardProps {
  doctor: DoctorItem;
  onBookClinic: (doctor: DoctorItem, clinic: DoctorClinic) => void;
  isClinicActive?: (clinicId: number, clinicName: string) => boolean;
}

export const DoctorCard: React.FC<DoctorCardProps> = ({ doctor, onBookClinic, isClinicActive }) => {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col h-fit">
      {/* Top Section: Doctor Info & Specialization */}
      <div className="p-5 sm:p-6 pb-4">
        <div className="flex items-start gap-4">
          {/* Generic Doctor Avatar */}
          <div className="relative shrink-0">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-100 via-blue-50 to-indigo-100 border-2 border-sky-200/80 flex items-center justify-center text-sky-700 shadow-inner overflow-hidden">
              <svg
                className="w-10 h-10 text-sky-600 drop-shadow-xs"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 2C9.243 2 7 4.243 7 7c0 2.457 1.776 4.502 4.103 4.912C7.306 12.441 4.5 15.688 4.5 19.5v1.25a.75.75 0 00.75.75h13.5a.75.75 0 00.75-.75V19.5c0-3.812-2.806-7.059-6.603-7.588C15.224 11.502 17 9.457 17 7c0-2.757-2.243-5-5-5zm0 1.5c1.93 0 3.5 1.57 3.5 3.5S13.93 10.5 12 10.5 8.5 8.93 8.5 7 10.07 3.5 12 3.5zM6.02 19.5c.29-3.322 3.064-5.908 6.48-5.908 3.416 0 6.19 2.586 6.48 5.908H6.02z" />
                <path
                  d="M12 6.5a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0112 6.5zm-1.5 1.5a.75.75 0 01.75-.75h1.5a.75.75 0 010 1.5h-1.5a.75.75 0 01-.75-.75z"
                  fill="#0284C7"
                />
              </svg>
            </div>
            {/* Verified Medical Badge */}
            <span
              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-white shadow-xs"
              title="Verified Doctor"
            >
              <ShieldCheck className="w-3 h-3" />
            </span>
          </div>

          {/* Name & Specialization */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
                Dr. {doctor.name}
              </h3>
            </div>

            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/80">
                <HeartPulse className="w-3 h-3 text-sky-600" />
                {doctor.specialization}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Clinics Section: Under the doctor's info, loop through their clinics */}
      <div className="p-5 sm:p-6 pt-0 space-y-3.5">
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-sky-600" />
            Available Clinics ({doctor.clinics?.length || 0})
          </span>
        </div>

        {doctor.clinics && doctor.clinics.length > 0 ? (
          doctor.clinics.map((clinic, cIdx) => (
            <div
              key={`doc-clinic-${clinic.id || 'c'}-${cIdx}`}
              className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/80 hover:bg-sky-50/40 border border-slate-200/70 hover:border-sky-200 transition-colors flex flex-col gap-3"
            >
              {/* Clinic Name, Address, & Price */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-800 tracking-tight flex items-center gap-1.5 truncate">
                    <Building2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="truncate">{clinic.name}</span>
                  </h4>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1 truncate">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{clinic.address}</span>
                  </p>
                </div>

                {/* Price (Prominently Highlighted) */}
                <div className="text-right shrink-0">
                  <div className="inline-flex items-baseline gap-0.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 shadow-2xs">
                    <span className="text-xs font-semibold">$</span>
                    <span className="text-base font-extrabold tracking-tight">
                      {clinic.price}
                    </span>
                  </div>
                  <span className="block text-[10px] text-slate-400 font-medium mt-0.5">
                    per visit
                  </span>
                </div>
              </div>

              {/* Visually Appealing List/Chips of the Schedules (Day + Time) */}
              {clinic.schedules && clinic.schedules.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Schedules:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {clinic.schedules.map((schedule, sIdx) => (
                      <span
                        key={sIdx}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white text-slate-700 border border-slate-200 shadow-2xs"
                      >
                        <span className="font-bold text-sky-700">{schedule.day}:</span>
                        <span className="text-slate-500">
                          {schedule.startTime} - {schedule.endTime}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Distinct "Book Appointment" Button for EACH Clinic with active appointment check */}
              {(() => {
                const isActive = isClinicActive ? isClinicActive(clinic.id, clinic.name) : false;

                if (isActive) {
                  return (
                    <div className="pt-2 border-t border-slate-200/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Active Visit Booked</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBookClinic(doctor, clinic)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-500 bg-slate-100 hover:bg-amber-100/70 hover:text-amber-900 border border-slate-300/80 hover:border-amber-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.98]"
                        title="You already have an active appointment at this clinic. Click to view booking notice."
                      >
                        <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Book Appointment</span>
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100/90 px-1.5 py-0.5 rounded">
                          Active
                        </span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onBookClinic(doctor, clinic)}
                      className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-700 hover:to-blue-700 shadow-sm shadow-sky-600/20 hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Book Appointment</span>
                      <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                    </button>
                  </div>
                );
              })()}
            </div>
          ))
        ) : (
          <div className="p-3 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
            No active clinic locations listed
          </div>
        )}
      </div>
    </div>
  );
};
