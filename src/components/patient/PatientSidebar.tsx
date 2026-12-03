import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  CalendarCheck,
  User,
  HeartPulse,
  LogOut,
  Sparkles,
  ChevronRight,
  Shield,
  Activity,
  PhoneCall,
  Bell,
  Stethoscope,
  FileText,
} from 'lucide-react';
import { getStoredAuthToken, logout } from '../../utils/tokenStorage';
import { getConsolidatedAppointments } from '../../services/appointmentsService';

interface PatientSidebarProps {
  activeNav: string;
  onSelectNav: (nav: string) => void;
  onExitToPortal: () => void;
  patientName?: string;
  patientEmail?: string | null;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const PatientSidebar: React.FC<PatientSidebarProps> = ({
  activeNav,
  onSelectNav,
  onExitToPortal,
  patientName = 'Patient',
  patientEmail,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  // Dynamic active scheduled appointments count state
  const [activeAppointmentsCount, setActiveAppointmentsCount] = useState<number | null>(null);

  /**
   * 1. Make an HTTP GET request to https://localhost:7257/api/Appointments/My-Appointments when mounted.
   * 2. Calculate the number of active appointments by filtering data for items where appointmentStatus === 'Scheduled'.
   */
  const fetchActiveAppointments = useCallback(async () => {
    try {
      const authToken = getStoredAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }

      const response = await fetch('https://localhost:7257/api/Appointments/My-Appointments', {
        method: 'GET',
        headers,
      });

      if (response.ok) {
        const result = await response.json();
        const items = Array.isArray(result?.data)
          ? result.data
          : Array.isArray(result)
          ? result
          : [];
        const scheduledCount = items.filter(
          (apt: any) => apt?.appointmentStatus === 'Scheduled'
        ).length;

        setActiveAppointmentsCount(scheduledCount);
        return;
      }
    } catch (err) {
      console.warn(
        'GET https://localhost:7257/api/Appointments/My-Appointments offline or unreachable, using local appointments fallback:',
        err
      );
    }

    // Graceful fallback to consolidated local appointments if backend server is unreachable
    try {
      const localData = getConsolidatedAppointments();
      const scheduledCount = localData.filter(
        (apt) => apt.appointmentStatus === 'Scheduled'
      ).length;
      setActiveAppointmentsCount(scheduledCount);
    } catch {
      setActiveAppointmentsCount(0);
    }
  }, []);

  useEffect(() => {
    fetchActiveAppointments();

    // Listen to real-time events when appointments are booked or modified in the portal
    const handleUpdate = () => {
      fetchActiveAppointments();
    };

    window.addEventListener('storage', handleUpdate);
    window.addEventListener('appointments-updated', handleUpdate);

    return () => {
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('appointments-updated', handleUpdate);
    };
  }, [fetchActiveAppointments]);

  // 3. Dynamic badge string
  // 4. If the count is 0, hide the badge for a sleek, clean modern Tailwind UI
  const appointmentsBadge =
    activeAppointmentsCount !== null && activeAppointmentsCount > 0
      ? `${activeAppointmentsCount} Active`
      : null;

  const navItems = [
    {
      id: 'find-doctors',
      label: 'Find Doctors',
      icon: Search,
      badge: 'Explore',
      badgeColor: 'bg-sky-100 text-sky-800',
    },
    {
      id: 'my-appointments',
      label: 'My Appointments',
      icon: CalendarCheck,
      badge: appointmentsBadge,
      badgeColor: 'bg-blue-100 text-blue-700',
    },
    {
      id: 'medical-records',
      label: 'Medical Records',
      icon: FileText,
      badge: 'New',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 left-0 bottom-0 z-40 w-72 bg-white border-r border-slate-200/80 flex flex-col justify-between transition-transform duration-300 lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Logo & Brand */}
          <div className="p-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-500 via-blue-600 to-indigo-600 p-0.5 shadow-md shadow-sky-500/20 flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center">
                  <HeartPulse className="w-6 h-6 text-sky-600" />
                </div>
              </div>
              <div>
                <h1 className="font-extrabold text-slate-900 tracking-tight text-base flex items-center gap-1.5">
                  CuraHealth
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">
                    Patient
                  </span>
                </h1>
                <p className="text-xs text-slate-400 font-medium">Healthcare Portal</p>
              </div>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="p-4 space-y-1.5">
            <span className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
              Menu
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
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>

                  {item.badge && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        isActive ? 'bg-white/20 text-white' : item.badgeColor
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick Help Card */}
          <div className="mx-4 mt-4 p-4 rounded-2xl bg-gradient-to-br from-sky-50 via-blue-50/50 to-indigo-50 border border-sky-100">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
              <PhoneCall className="w-4 h-4 text-sky-600" />
              <span>Need Assistance?</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Medical emergency hotlines and 24/7 online triage support are available anytime.
            </p>
            <div className="mt-2.5 flex items-center justify-between text-xs font-bold text-sky-700">
              <span>Emergency 123</span>
              <span className="text-slate-300">•</span>
              <span>Support 19999</span>
            </div>
          </div>
        </div>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-100 border border-sky-200 text-sky-700 font-bold flex items-center justify-center text-xs shrink-0">
                {patientName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 truncate">{patientName}</p>
                <p className="text-[10px] text-slate-400 truncate">
                  {patientEmail || 'patient@curahealth.com'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                logout();
                onExitToPortal();
              }}
              className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer"
              title="Return to Registration / Sign In Portal"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
