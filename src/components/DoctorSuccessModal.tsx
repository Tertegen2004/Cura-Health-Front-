import React from 'react';
import {
  CheckCircle2,
  Mail,
  Phone,
  FileCheck,
  Stethoscope,
  X,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { DoctorRegistrationModel } from '../types/doctor';
import { formatFileSize } from '../utils/doctorValidation';

interface DoctorSuccessModalProps {
  doctor: DoctorRegistrationModel;
  apiMessage?: string;
  onClose: () => void;
  onProceedToLogin?: () => void;
}

export const DoctorSuccessModal: React.FC<DoctorSuccessModalProps> = ({
  doctor,
  onClose,
  onProceedToLogin,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doctor-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 p-6 sm:p-8 relative animate-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Success Badge */}
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 border-2 border-emerald-200/80 flex items-center justify-center text-emerald-600 mb-3.5 shadow-md shadow-emerald-500/15">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <h3
            id="doctor-modal-title"
            className="text-xl font-extrabold text-slate-900 tracking-tight"
          >
            Register Succeeded
          </h3>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 mt-2">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Waiting for approval</span>
          </div>

          {/* Exact Required Success Message */}
          <div className="mt-4 w-full bg-emerald-50/80 border border-emerald-200/80 rounded-2xl p-4 text-left">
            <p className="text-sm font-semibold text-emerald-950 leading-relaxed">
              Register Succeeded, Waiting for approval. Your medical credentials have been submitted for review. Login is disabled until an administrator approves your license.
            </p>
          </div>
        </div>

        {/* Doctor Summary Card */}
        {doctor.firstName && (
          <div className="mt-4 bg-slate-50/80 rounded-2xl p-3.5 border border-slate-100 space-y-2.5 text-xs">
            <div className="flex items-center gap-3 pb-2.5 border-b border-slate-200/70">
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
                <Stethoscope className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Dr. {doctor.firstName} {doctor.lastName}
                </p>
                {doctor.specialization && (
                  <span className="inline-block px-2 py-0.5 mt-0.5 text-[10px] font-semibold text-blue-700 bg-blue-100/70 rounded-md">
                    {doctor.specialization}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5 text-slate-600">
              {doctor.email && (
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="text-[11px] font-medium text-slate-800 truncate">{doctor.email}</span>
                </div>
              )}
              {doctor.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span className="text-[11px] font-mono text-slate-800">{doctor.phone}</span>
                </div>
              )}
              {doctor.licenseFile && (
                <div className="flex items-center gap-2 pt-1 border-t border-slate-200/60">
                  <FileCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="text-[11px] text-slate-700 truncate font-medium">
                    {doctor.licenseFile.name} ({formatFileSize(doctor.licenseFile.size)})
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Controls (OK and Close) - No setTimeout or auto-closing */}
        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onProceedToLogin || onClose}
            className="flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-[#4E77F7] to-[#3662F3] hover:from-[#3D66ED] hover:to-[#2653EB] text-white font-semibold text-sm shadow-md shadow-blue-500/20 hover:shadow-blue-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
          >
            <span>OK</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-3 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
