import React from 'react';
import {
  Building2,
  CalendarDays,
  Clock,
  Settings,
  Activity,
  LogOut,
  Stethoscope,
  Sparkles,
  ShieldCheck,
  FileText,
  ListOrdered,
} from 'lucide-react';

interface DoctorSidebarProps {
  clinicsCount: number;
  activeNav: string;
  onSelectNav: (nav: string) => void;
  onExitToPortal: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  doctorEmail?: string | null;
}

export const DoctorSidebar: React.FC<DoctorSidebarProps> = ({
  clinicsCount,
  activeNav,
  onSelectNav,
  onExitToPortal,
  isOpenMobile = false,
  onCloseMobile,
  doctorEmail,
}) => {
  const navItems = [
    {
      id: 'patient-queue',
      label: 'Patient Queue',
      icon: ListOrdered,
      badge: 'Live',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
    {
      id: 'my-clinics',
      label: 'My Clinics',
      icon: Building2,
      badge: clinicsCount > 0 ? clinicsCount : null,
      badgeColor: 'bg-teal-100 text-teal-800',
    },
    {
      id: 'appointments',
      label: 'Appointments',
      icon: CalendarDays,
      badge: null,
      badgeColor: '',
    },
  ];

  const content = (
    <div className="h-full flex flex-col justify-between p-4 sm:p-5 bg-white border-r border-slate-200">
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2 py-3 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-600 via-teal-500 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-teal-500/20">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 tracking-tight leading-tight">
              CuraHealth
            </h1>
            <span className="text-[11px] font-semibold text-teal-600 uppercase tracking-wider block">
              Doctor Dashboard
            </span>
          </div>
        </div>

        {/* Doctor Profile Mini Capsule */}
        <div className="mb-6 p-3 rounded-2xl bg-gradient-to-br from-slate-50 to-teal-50/40 border border-teal-100/80 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
            MD
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold text-slate-900 truncate">
                {doctorEmail ? doctorEmail.split('@')[0] : 'Dr. Practitioner'}
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {doctorEmail || 'Physician Account'}
            </p>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider px-3 mb-2 block">
            Practice Management
          </span>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectNav(item.id);
                  if (onCloseMobile) onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive ? 'text-white' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      isActive
                        ? 'bg-teal-700/60 text-white'
                        : item.badgeColor
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Info & Portal Exit */}
      <div className="pt-4 border-t border-slate-100 space-y-3">
        {/* Quick status badge */}
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="font-semibold text-slate-700">Practice Status</span>
          </div>
          <span className="text-[11px] font-bold text-emerald-600">Online</span>
        </div>

        {/* Exit Button */}
        <button
          type="button"
          onClick={onExitToPortal}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Exit to Main Portal</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 z-30">
        {content}
      </aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {content}
          </div>
        </div>
      )}
    </>
  );
};
