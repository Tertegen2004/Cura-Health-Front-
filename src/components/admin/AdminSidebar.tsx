import React from 'react';
import {
  ShieldCheck,
  UserCheck,
  Users,
  FileCheck2,
  Settings,
  ArrowLeft,
  Activity,
  LogOut,
  Stethoscope,
} from 'lucide-react';

interface AdminSidebarProps {
  pendingCount: number;
  activeNav: string;
  onSelectNav: (nav: string) => void;
  onExitToPortal: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  pendingCount,
  activeNav,
  onSelectNav,
  onExitToPortal,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  const navItems = [
    {
      id: 'pending-doctors',
      label: 'Pending Doctors',
      icon: UserCheck,
      badge: pendingCount > 0 ? pendingCount : null,
      badgeColor: 'bg-amber-100 text-amber-800',
    },
    {
      id: 'verified-doctors',
      label: 'Verified Doctors',
      icon: ShieldCheck,
      badge: null,
      badgeColor: '',
    },
    {
      id: 'patient-records',
      label: 'Patient Records',
      icon: Users,
      badge: null,
      badgeColor: '',
    },
    {
      id: 'verification-logs',
      label: 'Audit & Reports',
      icon: FileCheck2,
      badge: null,
      badgeColor: '',
    },
  ];

  const content = (
    <div className="h-full flex flex-col justify-between p-4 sm:p-5 bg-white border-r border-slate-200">
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2 py-3 mb-6">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 tracking-tight leading-tight">
              CuraHealth
            </h1>
            <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider block">
              Admin Portal
            </span>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider px-3 mb-2 block">
            Verification & Access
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
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive ? 'bg-white/20 text-white' : item.badgeColor
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Switch Back to Public Portal Link */}
        <div className="mt-8 pt-6 border-t border-slate-100">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider px-3 mb-2 block">
            Public Gateway
          </span>
          <button
            type="button"
            onClick={onExitToPortal}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-blue-600 hover:bg-blue-50/70 border border-transparent hover:border-blue-100 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-slate-400" />
            <span>Registration Portal</span>
          </button>
        </div>
      </div>

      {/* Admin User Footer Profile */}
      <div className="pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              AD
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">
                Admin Officer
              </p>
              <p className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Online · System Admin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExitToPortal}
            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors rounded-lg hover:bg-white"
            title="Exit to Registration Portal"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block w-64 h-screen sticky top-0 shrink-0">
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 h-full z-10 animate-in slide-in-from-left duration-200">
            {content}
          </div>
        </div>
      )}
    </>
  );
};
