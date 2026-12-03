import React from 'react';
import { Activity, Users, ShieldCheck, PhoneCall } from 'lucide-react';

interface ClinicHeaderProps {
  patientCount: number;
  onOpenDirectory: () => void;
  onOpenSignIn: () => void;
}

export const ClinicHeader: React.FC<ClinicHeaderProps> = ({
  patientCount,
  onOpenDirectory,
  onOpenSignIn,
}) => {
  return (
    <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between border-b border-blue-100/60 bg-white/40 backdrop-blur-md rounded-2xl mb-6 shadow-sm">
      {/* Zone 1: Brand wordmark */}
      <a href="#" className="flex items-center gap-2.5 group">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
          <Activity className="w-5 h-5 text-white" />
        </div>
        <div className="flex flex-col">
          <span className="text-lg font-bold tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors">
            CuraHealth Clinic
          </span>
          <span className="text-[11px] text-slate-500 tracking-normal font-medium -mt-1">
            Care & Patient Services
          </span>
        </div>
      </a>

      {/* Zone 2: Navigation Links */}
      <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
        <a href="#services" className="hover:text-blue-600 transition-colors">
          Clinical Services
        </a>
        <a href="#doctors" className="hover:text-blue-600 transition-colors">
          Find Doctors
        </a>
        <a href="#telehealth" className="hover:text-blue-600 transition-colors">
          Telehealth
        </a>
        <span className="text-slate-300">·</span>
        <button
          onClick={onOpenSignIn}
          className="hover:text-blue-600 transition-colors font-medium text-slate-700 cursor-pointer"
        >
          Sign In
        </button>
      </nav>

      {/* Zone 3: Primary Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenDirectory}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 rounded-xl transition-all shadow-sm active:scale-95 cursor-pointer whitespace-nowrap"
          title="View all registered clinic patients in local database"
        >
          <Users className="w-3.5 h-3.5" />
          <span>Patient Registry</span>
          <span className="px-1.5 py-0.2 bg-blue-600 text-white rounded-full text-[10px] font-mono tabular-nums">
            {patientCount}
          </span>
        </button>

        <a
          href="tel:911"
          className="hidden sm:flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl transition-colors shadow-2xs whitespace-nowrap"
        >
          <PhoneCall className="w-3.5 h-3.5 text-rose-500" />
          <span>24/7 Helpline</span>
        </a>
      </div>
    </header>
  );
};
