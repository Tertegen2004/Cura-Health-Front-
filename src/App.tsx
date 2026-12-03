import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { RegistrationVisualPanel } from './components/RegistrationVisualPanel';
import { PatientRegistrationForm } from './components/PatientRegistrationForm';
import { DoctorRegistrationForm } from './components/DoctorRegistrationForm';
import { RegistrationSuccessModal } from './components/RegistrationSuccessModal';
import { PatientDirectoryModal } from './components/PatientDirectoryModal';
import { SignInModal } from './components/SignInModal';
import { RoleToggleSwitch, RegistrationRole } from './components/RoleToggleSwitch';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { DoctorDashboard } from './components/doctor/DoctorDashboard';
import { PatientDashboard } from './components/patient/PatientDashboard';
import { ResetPasswordModal } from './components/ResetPasswordModal';
import { LandingPage } from './components/LandingPage';
import { PatientRegistrationModel, StoredPatientRecord } from './types/patient';
import { DoctorRegistrationModel } from './types/doctor';

import { logout } from './utils/tokenStorage';

const STORAGE_KEY = 'curahealth_patient_records';

const INITIAL_SEEDED_PATIENTS: StoredPatientRecord[] = [
  {
    id: 'seed-1',
    patientRecordNumber: 'PAT-2026-1049',
    registeredAt: '2026-10-07T10:15:30.000Z',
    firstName: 'Sophia',
    lastName: 'Martinez',
    email: 'sophia.martinez@medicare.net',
    password: 'SecurePass@2026',
    confirmPassword: 'SecurePass@2026',
    dateOfBirth: '1992-08-14T00:00:00.000Z',
    address: '450 North Medical Way, Apt 4B, Seattle, WA',
    phone: '01234567891',
  },
];

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const [currentView, setCurrentView] = useState<'landing' | 'patient' | 'doctor' | 'admin' | 'portal'>(() => {
    const path = location.pathname.toLowerCase();
    if (path === '/login' || path === '/register') {
      return 'portal';
    }
    return 'landing';
  });
  const [activeRole, setActiveRole] = useState<RegistrationRole>('patient');

  const [patients, setPatients] = useState<StoredPatientRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // fallback
    }
    return INITIAL_SEEDED_PATIENTS;
  });

  const [activeSuccessPatient, setActiveSuccessPatient] =
    useState<StoredPatientRecord | null>(null);

  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const [isSignInOpen, setIsSignInOpen] = useState(() => {
    return location.pathname.toLowerCase() === '/login';
  });
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [resetPasswordEmail, setResetPasswordEmail] = useState('');
  const didJustLoginRef = useRef(false);

  // Sync React Router location changes (e.g. navigate('/login', { replace: true }), /register, /)
  useEffect(() => {
    const path = location.pathname.toLowerCase();
    if (path === '/login') {
      setCurrentView('portal');
      setIsSignInOpen(true);
    } else if (path === '/register') {
      setCurrentView('portal');
      setIsSignInOpen(false);
    } else if (path === '/' && currentView === 'portal') {
      setCurrentView('landing');
      setIsSignInOpen(false);
    }
  }, [location.pathname, location.key]);

  // Sync with localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
    } catch {
      // ignore
    }
  }, [patients]);

  const handlePatientRegistrationSuccess = (data: PatientRegistrationModel) => {
    const newRecord: StoredPatientRecord = {
      ...data,
      id: `pat-${Date.now()}`,
      patientRecordNumber: `PAT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      registeredAt: new Date().toISOString(),
    };

    setPatients((prev) => [newRecord, ...prev]);
  };

  const handleDoctorRegistrationSuccess = () => {
    // Handled directly inside DoctorRegistrationForm modal
  };

  const handleClearAllPatients = () => {
    if (window.confirm('Are you sure you want to clear the local patient registry?')) {
      setPatients([]);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  // If Landing Page is active, render it
  if (currentView === 'landing') {
    return (
      <LandingPage
        onNavigateLogin={() => {
          navigate('/login');
          setCurrentView('portal');
          setIsSignInOpen(true);
        }}
        onNavigateRegister={() => {
          navigate('/register');
          setCurrentView('portal');
          setIsSignInOpen(false);
        }}
      />
    );
  }

  // If Patient Dashboard is active, render it
  if (currentView === 'patient') {
    return (
      <PatientDashboard
        onExitToPortal={() => {
          logout();
          setCurrentView('landing');
        }}
      />
    );
  }

  // If Admin Dashboard is active, render it
  if (currentView === 'admin') {
    return (
      <AdminDashboard
        onExitToPortal={() => {
          logout();
          setCurrentView('landing');
        }}
      />
    );
  }

  // If Doctor Dashboard is active, render it
  if (currentView === 'doctor') {
    return (
      <DoctorDashboard
        onExitToPortal={() => {
          logout();
          setCurrentView('landing');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#EDF2FB] text-slate-800 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-x-hidden">
      {/* Top Bar to Return to Landing Page */}
      <div className="max-w-5xl w-full mx-auto mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            navigate('/');
            setCurrentView('landing');
          }}
          className="px-4 py-2 rounded-xl bg-white/90 hover:bg-white text-xs font-bold text-[#0f766e] border border-slate-200/80 shadow-xs transition-all cursor-pointer"
        >
          ← Back to CuraHealth Home
        </button>
      </div>

      {/* Main Container Area */}
      <main className="w-full flex items-center justify-center relative z-10 py-4">
        <div className="max-w-5xl w-full mx-auto bg-white rounded-3xl lg:rounded-[36px] shadow-[0_25px_70px_-15px_rgba(59,112,245,0.22)] border border-blue-100/70 overflow-hidden flex flex-col lg:flex-row transition-all duration-300">
          {/* Left Column: Visual & Brand Aesthetic Panel (Dynamically adapts to Patient vs Doctor) */}
          <RegistrationVisualPanel role={activeRole} />

          {/* Right Column: Unified Form Container with Animated Toggle */}
          <div className="w-full lg:w-[55%] bg-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
            <div>
              {/* Top Clinic Squircle Logo */}
              <div className="flex justify-center mb-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-500 via-blue-600 to-cyan-400 p-0.5 shadow-md shadow-blue-500/20 flex items-center justify-center">
                  <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center">
                    <svg className="w-8 h-8" viewBox="0 0 36 36" fill="none">
                      <circle cx="18" cy="18" r="10" stroke="#3B82F6" strokeWidth="4" />
                      <path
                        d="M18 8V28M8 18H28"
                        stroke="#2563EB"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                      <circle cx="23" cy="13" r="3.5" fill="#00D2FF" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* 1. Animated Role Toggle Switch (Patient vs Doctor) */}
              <RoleToggleSwitch
                activeRole={activeRole}
                onChangeRole={setActiveRole}
              />

              {/* Heading & Subtitle */}
              <div className="text-center mb-5">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Hello ! Welcome
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {activeRole === 'doctor'
                    ? 'Doctor Registration · Submit accredited physician credentials'
                    : 'Patient Registration · Please enter your details to register'}
                </p>
              </div>

              {/* Form Content with Smooth Animated Transition */}
              <AnimatePresence mode="wait">
                {activeRole === 'patient' ? (
                  <motion.div
                    key="patient-form-view"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.18 }}
                  >
                    <PatientRegistrationForm
                      onSubmitSuccess={handlePatientRegistrationSuccess}
                      onOpenSignIn={() => navigate('/login')}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="doctor-form-view"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.18 }}
                  >
                    <DoctorRegistrationForm
                      onSubmitSuccess={handleDoctorRegistrationSuccess}
                      onOpenSignIn={() => navigate('/login')}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>

      {/* Patient Registration Success Prompt */}
      {activeSuccessPatient && (
        <RegistrationSuccessModal
          patient={activeSuccessPatient}
          onClose={() => setActiveSuccessPatient(null)}
        />
      )}


      {/* Patient Directory Modal */}
      {isDirectoryOpen && (
        <PatientDirectoryModal
          patients={patients}
          onClose={() => setIsDirectoryOpen(false)}
          onClearAll={handleClearAllPatients}
        />
      )}

      {/* Sign In Modal */}
      <AnimatePresence>
        {isSignInOpen && (
          <SignInModal
            initialSuccessMessage={
              (location.state as { registrationSuccess?: string } | null)?.registrationSuccess || null
            }
            onClose={() => {
              setIsSignInOpen(false);
              if (didJustLoginRef.current) {
                didJustLoginRef.current = false;
                return;
              }
              if (location.pathname.toLowerCase() === '/login') {
                navigate('/register', { replace: true });
              }
            }}
            onSwitchToRegister={() => {
              setIsSignInOpen(false);
              navigate('/register');
            }}
            registeredPatients={patients}
            onSuccessLogin={(role) => {
              didJustLoginRef.current = true;
              setIsSignInOpen(false);
              navigate('/', { replace: true });
              if (role === 'Patient') {
                setCurrentView('patient');
              } else if (role === 'Doctor') {
                setCurrentView('doctor');
              } else if (role === 'Admin') {
                setCurrentView('admin');
              }
            }}
            onOpenForgotPassword={(email) => {
              setIsSignInOpen(false);
              setResetPasswordEmail(email || '');
              setIsResetPasswordOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* 2-Step Highly Animated Password Reset Modal */}
      <ResetPasswordModal
        isOpen={isResetPasswordOpen}
        initialEmail={resetPasswordEmail}
        onClose={() => setIsResetPasswordOpen(false)}
        onSuccessProceedToLogin={() => {
          setIsResetPasswordOpen(false);
          setIsSignInOpen(true);
        }}
      />
    </div>
  );
}

