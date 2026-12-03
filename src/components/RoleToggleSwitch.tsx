import React from 'react';
import { motion } from 'motion/react';
import { User, Stethoscope } from 'lucide-react';

export type RegistrationRole = 'patient' | 'doctor';

interface RoleToggleSwitchProps {
  activeRole: RegistrationRole;
  onChangeRole: (role: RegistrationRole) => void;
}

export const RoleToggleSwitch: React.FC<RoleToggleSwitchProps> = ({
  activeRole,
  onChangeRole,
}) => {
  return (
    <div className="w-full flex justify-center mb-6">
      <div className="inline-flex p-1.5 bg-slate-100/90 backdrop-blur-xs rounded-2xl border border-slate-200/80 shadow-inner relative max-w-sm w-full">
        {/* Patient Tab Button */}
        <button
          type="button"
          onClick={() => onChangeRole('patient')}
          className={`relative z-10 flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer select-none ${
            activeRole === 'patient'
              ? 'text-blue-700'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {activeRole === 'patient' && (
            <motion.div
              layoutId="activeRoleIndicator"
              className="absolute inset-0 bg-white rounded-xl shadow-md border border-slate-200/50"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
          <span className="relative z-10 flex items-center gap-2">
            <User className="w-4 h-4" />
            <span>Patient</span>
          </span>
        </button>

        {/* Doctor Tab Button */}
        <button
          type="button"
          onClick={() => onChangeRole('doctor')}
          className={`relative z-10 flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer select-none ${
            activeRole === 'doctor'
              ? 'text-blue-700'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {activeRole === 'doctor' && (
            <motion.div
              layoutId="activeRoleIndicator"
              className="absolute inset-0 bg-white rounded-xl shadow-md border border-slate-200/50"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
          <span className="relative z-10 flex items-center gap-2">
            <Stethoscope className="w-4 h-4" />
            <span>Doctor</span>
          </span>
        </button>
      </div>
    </div>
  );
};
