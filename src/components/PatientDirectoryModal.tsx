import React, { useState } from 'react';
import {
  X,
  Search,
  User,
  Phone,
  Mail,
  Calendar,
  MapPin,
  Download,
  Copy,
  Check,
  ChevronRight,
  Database,
  Trash2,
} from 'lucide-react';
import { StoredPatientRecord } from '../types/patient';
import { calculateAge } from '../utils/validation';

interface PatientDirectoryModalProps {
  patients: StoredPatientRecord[];
  onClose: () => void;
  onClearAll: () => void;
}

export const PatientDirectoryModal: React.FC<PatientDirectoryModalProps> = ({
  patients,
  onClose,
  onClearAll,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<StoredPatientRecord | null>(
    patients.length > 0 ? patients[0] : null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredPatients = patients.filter((p) => {
    const term = searchTerm.toLowerCase();
    return (
      p.firstName.toLowerCase().includes(term) ||
      p.lastName.toLowerCase().includes(term) ||
      p.email.toLowerCase().includes(term) ||
      p.phone.includes(term) ||
      p.patientRecordNumber.toLowerCase().includes(term)
    );
  });

  const handleCopyJson = (patient: StoredPatientRecord) => {
    // Strip metadata to show exact requested json format
    const jsonToCopy = {
      firstName: patient.firstName,
      lastName: patient.lastName,
      email: patient.email,
      password: patient.password,
      confirmPassword: patient.confirmPassword,
      dateOfBirth: patient.dateOfBirth,
      address: patient.address,
      phone: patient.phone,
    };
    navigator.clipboard.writeText(JSON.stringify(jsonToCopy, null, 2));
    setCopiedId(patient.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportAll = () => {
    const exportData = patients.map((p) => ({
      firstName: p.firstName,
      lastName: p.lastName,
      email: p.email,
      password: p.password,
      confirmPassword: p.confirmPassword,
      dateOfBirth: p.dateOfBirth,
      address: p.address,
      phone: p.phone,
    }));
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `curahealth-all-patients-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-100 flex flex-col h-[85vh]">
        {/* Header */}
        <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Clinic Patient Registry</h3>
              <p className="text-xs text-slate-400">
                {patients.length} Registered {patients.length === 1 ? 'Patient' : 'Patients'} · Electronic Health Records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {patients.length > 0 && (
              <>
                <button
                  onClick={handleExportAll}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                  title="Export all patient models as JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Export All</span>
                </button>
                <button
                  onClick={onClearAll}
                  className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  title="Clear registry"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, 11-digit phone, email, or MRN..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {/* Patient List (Left 2 columns) */}
          <div className="md:col-span-2 overflow-y-auto p-3 space-y-2 max-h-[350px] md:max-h-none">
            {filteredPatients.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                {patients.length === 0 ? (
                  <>
                    <p className="font-semibold text-slate-600 mb-1">No registered patients yet.</p>
                    <p>Complete the registration form to add patient records.</p>
                  </>
                ) : (
                  <p>No patients matched "{searchTerm}".</p>
                )}
              </div>
            ) : (
              filteredPatients.map((patient) => {
                const isSelected = selectedPatient?.id === patient.id;
                return (
                  <div
                    key={patient.id}
                    onClick={() => setSelectedPatient(patient)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-blue-50/80 border-blue-300 shadow-xs'
                        : 'bg-white border-slate-200/80 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs text-slate-900 truncate">
                        {patient.firstName} {patient.lastName}
                      </span>
                      <span className="text-[10px] font-mono text-blue-700 bg-blue-100/70 px-1.5 py-0.5 rounded">
                        {patient.patientRecordNumber}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 space-y-0.5">
                      <p className="truncate">{patient.email}</p>
                      <p className="font-mono text-slate-600">{patient.phone}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Patient Details & JSON inspector (Right 3 columns) */}
          <div className="md:col-span-3 overflow-y-auto p-5 bg-slate-50/50 flex flex-col justify-between">
            {selectedPatient ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-lg font-bold text-slate-900">
                      {selectedPatient.firstName} {selectedPatient.lastName}
                    </h4>
                    <p className="text-xs text-slate-500 font-mono">
                      MRN: {selectedPatient.patientRecordNumber} · Registered{' '}
                      {new Date(selectedPatient.registeredAt).toLocaleDateString()}
                    </p>
                  </div>

                  <button
                    onClick={() => handleCopyJson(selectedPatient)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  >
                    {copiedId === selectedPatient.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 font-semibold">Copied JSON!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Model</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Key attributes card */}
                <div className="grid grid-cols-2 gap-3 text-xs bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      Email
                    </span>
                    <span className="font-medium text-slate-800 break-all">
                      {selectedPatient.email}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      Phone Number (11 digits)
                    </span>
                    <span className="font-mono font-medium text-slate-800">
                      {selectedPatient.phone}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      Date of Birth
                    </span>
                    <span className="font-medium text-slate-800">
                      {new Date(selectedPatient.dateOfBirth).toLocaleDateString()}
                      {calculateAge(selectedPatient.dateOfBirth) !== null &&
                        ` (${calculateAge(selectedPatient.dateOfBirth)} yrs)`}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                      Residential Address
                    </span>
                    <span className="font-medium text-slate-800 truncate block">
                      {selectedPatient.address}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Select a patient to view data model and details.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
