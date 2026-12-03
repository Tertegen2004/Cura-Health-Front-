import React from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Shield,
  Activity,
  Heart,
  FileCheck,
} from 'lucide-react';
import { getStoredUserEmail, getStoredUserName } from '../../utils/tokenStorage';

export const PatientProfileSection: React.FC = () => {
  const userEmail = getStoredUserEmail() || 'patient.user@curahealth.com';
  const userName = getStoredUserName('User');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-sky-600">
          Personal Information
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
          Patient Profile
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Manage your contact credentials, medical records, and notification preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col items-center text-center">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-sky-400 to-blue-600 p-1 shadow-md mb-4">
            <div className="w-full h-full bg-white rounded-[22px] flex items-center justify-center text-sky-600 font-extrabold text-2xl">
              {userName.charAt(0).toUpperCase()}
            </div>
          </div>
          <h3 className="text-lg font-bold text-slate-900">Welcome, {userName}</h3>
          <span className="text-xs font-medium text-slate-500">{userEmail}</span>
          <span className="mt-3 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Active Member
          </span>

          <div className="mt-6 w-full pt-4 border-t border-slate-100 space-y-2 text-left text-xs">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Patient ID</span>
              <span className="font-bold text-slate-800">PAT-2026-9042</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Blood Type</span>
              <span className="font-bold text-rose-600">O+ Positive</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Insurance</span>
              <span className="font-bold text-slate-800">MedNet Premium</span>
            </div>
          </div>
        </div>

        {/* Details Form Card */}
        <div className="md:col-span-2 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h4 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-3 flex items-center gap-2">
            <User className="w-4 h-4 text-sky-600" />
            General Information
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Full Name</label>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-medium text-slate-800">
                Patient User
              </div>
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1">Email Address</label>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-medium text-slate-800">
                {userEmail}
              </div>
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1">Mobile Phone</label>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-medium text-slate-800">
                +20 101 234 5678
              </div>
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1">Registered City</label>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-medium text-slate-800">
                Cairo, Egypt
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">Security: Encrypted Health Records</span>
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 transition-colors"
            >
              Update Preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
