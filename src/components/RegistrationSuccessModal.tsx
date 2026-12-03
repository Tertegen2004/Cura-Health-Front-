import React from 'react';
import { CheckCircle2, User, Mail, Phone, Calendar, MapPin, X } from 'lucide-react';
import { StoredPatientRecord } from '../types/patient';
import { calculateAge } from '../utils/validation';

interface RegistrationSuccessModalProps {
  patient: StoredPatientRecord;
  onClose: () => void;
  onRegisterAnother?: () => void;
  onOpenDirectory?: () => void;
}

export const RegistrationSuccessModal: React.FC<RegistrationSuccessModalProps> = ({
  patient,
  onClose,
}) => {
  const age = calculateAge(patient.dateOfBirth);

  const formattedDob = (() => {
    try {
      return new Date(patient.dateOfBirth).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch {
      return patient.dateOfBirth;
    }
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 p-6 sm:p-8 relative animate-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Success Badge */}
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 mb-3 shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Registration Successful!
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Patient account has been created successfully.
          </p>
        </div>

        {/* Patient Summary Card */}
        <div className="mt-6 bg-slate-50/80 rounded-2xl p-4 border border-slate-100 space-y-3">
          {/* Patient Name */}
          <div className="flex items-center gap-3 pb-3 border-b border-slate-200/70">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider block">
                Patient Name
              </span>
              <p className="text-base font-bold text-slate-900 truncate">
                {patient.firstName} {patient.lastName}
              </p>
            </div>
          </div>

          {/* Patient Info Fields */}
          <div className="space-y-2.5 text-xs">
            {/* Email */}
            <div className="flex items-start gap-2.5 text-slate-600">
              <Mail className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] text-slate-400 block font-medium">Email</span>
                <span className="font-medium text-slate-800 break-all">{patient.email}</span>
              </div>
            </div>

            {/* Phone */}
            <div className="flex items-start gap-2.5 text-slate-600">
              <Phone className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Phone</span>
                <span className="font-mono font-medium text-slate-800">{patient.phone}</span>
              </div>
            </div>

            {/* Date of Birth & Age */}
            <div className="flex items-start gap-2.5 text-slate-600">
              <Calendar className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">Date of Birth</span>
                <span className="font-medium text-slate-800">
                  {formattedDob}
                  {age !== null ? ` (${age} years old)` : ''}
                </span>
              </div>
            </div>

            {/* Address */}
            <div className="flex items-start gap-2.5 text-slate-600">
              <MapPin className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[10px] text-slate-400 block font-medium">Address</span>
                <span className="font-medium text-slate-800 truncate block">
                  {patient.address}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Done Button to Continue */}
        <div className="mt-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-[#4E77F7] to-[#3662F3] hover:from-[#3D66ED] hover:to-[#2653EB] text-white font-semibold text-sm tracking-wide shadow-md shadow-blue-500/25 hover:shadow-blue-500/35 transition-all active:scale-[0.99] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
