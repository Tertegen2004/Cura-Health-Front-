import React from 'react';
import {
  Building2,
  MapPin,
  Phone,
  Clock,
  Calendar,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Trash2,
  Edit,
} from 'lucide-react';
import { ClinicItem, ClinicSchedule } from '../../types/clinic';

interface ClinicCardProps {
  clinic: ClinicItem;
  onEdit?: (clinic: ClinicItem) => void;
  onDelete?: (clinic: ClinicItem) => void;
}

// Format 24-hr time like "10:00:00" to friendly "10:00 AM"
function formatTime(timeStr?: string): string {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  if (parts.length >= 2) {
    const hours = parseInt(parts[0], 10);
    const minutes = parts[1];
    if (isNaN(hours)) return timeStr;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const formattedHours = hours % 12 === 0 ? 12 : hours % 12;
    return `${formattedHours}:${minutes} ${ampm}`;
  }
  return timeStr;
}

export const ClinicCard: React.FC<ClinicCardProps> = ({
  clinic,
  onEdit,
  onDelete,
}) => {
  // Support both "phone number" (backend JSON key) and "phoneNumber"
  const phone = clinic['phone number'] || clinic.phoneNumber || 'Not specified';
  const schedules: ClinicSchedule[] = Array.isArray(clinic.schedules) ? clinic.schedules : [];

  return (
    <div className="group bg-white rounded-3xl border border-slate-200/80 hover:border-teal-300 shadow-xs hover:shadow-xl hover:shadow-teal-500/10 transition-all duration-300 flex flex-col justify-between overflow-hidden">
      {/* Top Header Card */}
      <div className="p-5 sm:p-6 pb-4">
        {/* Top Badges, Price Tag, and Delete Action */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 border border-teal-100 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50/80 px-2.5 py-0.5 rounded-full border border-teal-100/60">
              Clinic #{clinic.id}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Highlighted Price Badge */}
            <div className="flex items-baseline gap-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white px-3 py-1.5 rounded-2xl shadow-sm shadow-teal-500/20">
              <span className="text-xs font-semibold uppercase tracking-wider opacity-90">EGP</span>
              <span className="text-base sm:text-lg font-black tracking-tight">
                {typeof clinic.price === 'number' ? clinic.price.toFixed(2) : clinic.price}
              </span>
              <span className="text-[10px] opacity-80 font-medium">/visit</span>
            </div>

            {/* Stylish Edit Icon Button (Pencil icon with subtle blue/primary hover effect, static size) */}
            {onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(clinic);
                }}
                className="w-9 h-9 rounded-2xl bg-slate-50 hover:bg-blue-50 text-slate-400 hover:text-blue-600 border border-slate-200/80 hover:border-blue-200/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title={`Edit ${clinic.name}`}
                aria-label={`Edit ${clinic.name}`}
              >
                <Edit className="w-4 h-4 stroke-[2]" />
              </button>
            )}

            {/* Stylish Delete Icon Button (Trash bin with subtle red hover effect, static size) */}
            {onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(clinic);
                }}
                className="w-9 h-9 rounded-2xl bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/80 hover:border-rose-200/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title={`Delete ${clinic.name}`}
                aria-label={`Delete ${clinic.name}`}
              >
                <Trash2 className="w-4 h-4 stroke-[2]" />
              </button>
            )}
          </div>
        </div>

        {/* Clinic Bold Name Header */}
        <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight group-hover:text-teal-700 transition-colors">
          {clinic.name}
        </h3>

        {/* Address and Phone Number Details with subtle SVG icons */}
        <div className="mt-3.5 space-y-2 text-xs sm:text-sm text-slate-600">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0 group-hover:text-teal-600 transition-colors" />
            <span className="leading-snug text-slate-700 font-medium">{clinic.address}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Phone className="w-4 h-4 text-slate-400 shrink-0 group-hover:text-teal-600 transition-colors" />
            <a
              href={`tel:${phone}`}
              className="text-slate-700 font-mono font-medium hover:text-teal-600 transition-colors"
            >
              {phone}
            </a>
          </div>
        </div>
      </div>

      {/* Schedules Sub-Section */}
      <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5 text-teal-600" />
            <span>Weekly Schedule</span>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            {schedules.length} {schedules.length === 1 ? 'Slot' : 'Slots'}
          </span>
        </div>

        {schedules.length > 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/70 overflow-hidden shadow-2xs">
            <div className="divide-y divide-slate-100">
              {schedules.map((schedule, idx) => (
                <div
                  key={`${schedule.dayOfWeek}-${idx}`}
                  className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
                    <span className="font-bold text-slate-800">{schedule.dayOfWeek}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-600 bg-slate-100/90 px-2 py-0.5 rounded-md">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>
                      {formatTime(schedule.startTime)} - {formatTime(schedule.endTime)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-3 px-3 rounded-2xl bg-white border border-dashed border-slate-200 text-center text-xs text-slate-400">
            No active schedules configured
          </div>
        )}

        {/* Card Footer Details */}
        <div className="mt-3.5 pt-3 border-t border-slate-100/80 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 text-emerald-600 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>Accepting Consultations</span>
          </div>
          <span className="font-mono text-slate-400">Ref #{clinic.id.toString().padStart(4, '0')}</span>
        </div>
      </div>
    </div>
  );
};
