import React, { useState } from 'react';
import {
  Building2,
  Search,
  RefreshCw,
  Plus,
  Filter,
} from 'lucide-react';
import { ClinicItem } from '../../types/clinic';
import { ClinicCard } from './ClinicCard';

interface MyClinicsSectionProps {
  clinics: ClinicItem[];
  isLoading: boolean;
  pageNumber: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  onRefresh: () => void;
  onOpenCreateClinic: () => void;
  onEditClinic?: (clinic: ClinicItem) => void;
  onDeleteClinic?: (clinic: ClinicItem) => void;
  tokenUsed: string | null;
  backendError?: string;
  isFallback: boolean;
}

export const MyClinicsSection: React.FC<MyClinicsSectionProps> = ({
  clinics,
  isLoading,
  pageNumber,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onRefresh,
  onOpenCreateClinic,
  onEditClinic,
  onDeleteClinic,
  tokenUsed,
  backendError,
  isFallback,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [dayFilter, setDayFilter] = useState('all');

  // Filter clinics by search query (name, address, phone) and day of week
  const filteredClinics = clinics.filter((c) => {
    const phone = c['phone number'] || c.phoneNumber || '';
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      phone.toLowerCase().includes(q) ||
      c.id.toString().includes(q);

    if (!matchesSearch) return false;

    if (dayFilter !== 'all') {
      const hasDay = c.schedules?.some(
        (s) => s.dayOfWeek.toLowerCase() === dayFilter.toLowerCase()
      );
      if (!hasDay) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner / Hero Card consistent with Admin Dashboard aesthetic */}
      <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-teal-500/15 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 backdrop-blur-xs text-white">
                Physician Branch Directory
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              My Practice Clinics
            </h1>
            <p className="text-xs sm:text-sm text-teal-100 mt-1 max-w-xl leading-relaxed">
              Manage your registered clinic branches, consultation fees, and weekly schedule hours across health facilities.
            </p>
          </div>

          {/* Statistics Counters & Add Clinic Primary Button */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white/15 backdrop-blur-md rounded-2xl px-5 py-3 border border-white/20 text-center">
              <span className="block text-2xl sm:text-3xl font-black tracking-tight">
                {totalItems}
              </span>
              <span className="text-[11px] uppercase tracking-wider font-semibold text-teal-100">
                Total Clinics
              </span>
            </div>
            <div className="bg-white/15 backdrop-blur-md rounded-2xl px-5 py-3 border border-white/20 text-center">
              <span className="block text-2xl sm:text-3xl font-black tracking-tight">
                {clinics.reduce((acc, curr) => acc + (curr.schedules?.length || 0), 0)}
              </span>
              <span className="text-[11px] uppercase tracking-wider font-semibold text-teal-100">
                Weekly Slots
              </span>
            </div>

            {/* Primary 'Add New Clinic' Button at Top Right */}
            <button
              type="button"
              onClick={onOpenCreateClinic}
              className="px-5 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold text-teal-950 bg-white hover:bg-teal-50 shadow-lg shadow-teal-950/20 transition-all flex items-center gap-2 cursor-pointer border border-white/40 active:translate-y-0.5"
            >
              <Plus className="w-4 h-4 text-teal-700 stroke-[3]" />
              <span>Add New Clinic</span>
            </button>
          </div>
        </div>
      </div>

      {/* Control Bar: Search, Filters, Refresh */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by clinic name, address, or phone..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
          />
        </div>

        {/* Day Filter & Refresh button */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap justify-between sm:justify-end">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
              className="bg-transparent text-slate-700 font-semibold focus:outline-none cursor-pointer py-1 text-xs"
            >
              <option value="all">All Days</option>
              <option value="saturday">Saturday</option>
              <option value="sunday">Sunday</option>
              <option value="monday">Monday</option>
              <option value="tuesday">Tuesday</option>
              <option value="wednesday">Wednesday</option>
              <option value="thursday">Thursday</option>
              <option value="friday">Friday</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Reload clinics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Content: Loading Skeleton, Empty State, or Grid */}
      {isLoading ? (
        /* Modern Loading Skeleton */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <div className="h-6 w-24 bg-slate-200 rounded-full"></div>
                <div className="h-7 w-20 bg-slate-200 rounded-2xl"></div>
              </div>
              <div className="h-6 w-3/4 bg-slate-200 rounded-lg"></div>
              <div className="space-y-2">
                <div className="h-4 w-5/6 bg-slate-100 rounded"></div>
                <div className="h-4 w-1/2 bg-slate-100 rounded"></div>
              </div>
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <div className="h-4 w-28 bg-slate-200 rounded"></div>
                <div className="h-14 bg-slate-100 rounded-2xl"></div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredClinics.length === 0 ? (
        /* Elegant Empty State */
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center max-w-xl mx-auto shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
            <Building2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">
            {searchQuery || dayFilter !== 'all'
              ? 'No matching clinics found'
              : "You haven't added any clinics yet"}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
            {searchQuery || dayFilter !== 'all'
              ? 'Try modifying your search criteria or clearing filters to locate other registered branches.'
              : 'Add your medical clinic branches to manage patient consultations, set your consultation fees, and specify available schedule slots.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {searchQuery || dayFilter !== 'all' ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDayFilter('all');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors cursor-pointer"
              >
                Clear Search & Filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenCreateClinic}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-md shadow-teal-600/20 transition-all cursor-pointer flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Add First Clinic</span>
                </button>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reload Clinics</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Responsive Grid of Clinic Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredClinics.map((clinic, index) => (
            <ClinicCard
              key={`clinic-${clinic.id || 'c'}-${index}`}
              clinic={clinic}
              onEdit={onEditClinic}
              onDelete={onDeleteClinic}
            />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 flex items-center justify-between text-xs text-slate-600 shadow-xs">
          <span>
            Showing Page <strong className="text-slate-900">{pageNumber}</strong> of{' '}
            <strong className="text-slate-900">{totalPages}</strong> ({totalItems} total clinics)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1 || isLoading}
              onClick={() => onPageChange(pageNumber - 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pageNumber >= totalPages || isLoading}
              onClick={() => onPageChange(pageNumber + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
