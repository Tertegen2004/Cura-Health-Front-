import React from 'react';
import { ShieldCheck, HeartPulse, Stethoscope, Award, FileCheck2, UserCheck } from 'lucide-react';

interface RegistrationVisualPanelProps {
  role?: 'patient' | 'doctor';
}

export const RegistrationVisualPanel: React.FC<RegistrationVisualPanelProps> = ({
  role = 'patient',
}) => {
  const isDoctor = role === 'doctor';

  return (
    <div className="relative w-full lg:w-[45%] bg-gradient-to-br from-[#4F7BF7] via-[#3B66F5] to-[#234FEB] text-white p-8 sm:p-12 flex flex-col justify-between overflow-hidden select-none">


      {/* Top Content: Clinic Badge */}
      <div className="relative z-10 flex items-center gap-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 text-xs font-semibold tracking-wide text-white shadow-sm">
          {isDoctor ? (
            <Stethoscope className="w-3.5 h-3.5 text-cyan-200 animate-pulse" />
          ) : (
            <HeartPulse className="w-3.5 h-3.5 text-cyan-200 animate-pulse" />
          )}
          <span>{isDoctor ? 'CURACLINIC PHYSICIAN NETWORK' : 'CURACLINIC PATIENT PORTAL'}</span>
        </div>
      </div>

      {/* Center Hero Heading & Subtitle */}
      <div className="relative z-10 my-auto py-12">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-white text-balance drop-shadow-sm">
          {isDoctor ? (
            <>
              Medical Practice <br />
              starts here
            </>
          ) : (
            <>
              Healthcare <br />
              starts here
            </>
          )}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-blue-100/90 font-normal max-w-sm leading-relaxed">
          {isDoctor
            ? 'Register as an accredited physician & connect with thousands of patients worldwide.'
            : 'Create an account to join our patient portal and access your digital medical records.'}
        </p>

        {/* Feature Trust Bullets */}
        <div className="mt-8 space-y-3">
          {isDoctor ? (
            <>
              <div className="flex items-center gap-3 text-xs sm:text-sm text-blue-50 font-medium">
                <div className="w-5 h-5 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <Award className="w-3.5 h-3.5 text-cyan-300" />
                </div>
                <span>Accredited Medical License & Credential Verification</span>
              </div>

              <div className="flex items-center gap-3 text-xs sm:text-sm text-blue-50 font-medium">
                <div className="w-5 h-5 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-3.5 h-3.5 text-cyan-300" />
                </div>
                <span>Integrated Electronic Health Records & Digital Rx</span>
              </div>

              <div className="flex items-center gap-3 text-xs sm:text-sm text-blue-50 font-medium">
                <div className="w-5 h-5 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <UserCheck className="w-3.5 h-3.5 text-cyan-300" />
                </div>
                <span>Direct Telehealth Consultation & Patient Scheduling</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 text-xs sm:text-sm text-blue-50 font-medium">
                <div className="w-5 h-5 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                </div>
                <span>HIPAA Compliant & 256-bit Encrypted</span>
              </div>

              <div className="flex items-center gap-3 text-xs sm:text-sm text-blue-50 font-medium">
                <div className="w-5 h-5 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <Stethoscope className="w-3.5 h-3.5 text-cyan-300" />
                </div>
                <span>Instant Physician & Specialist Consultation</span>
              </div>

              <div className="flex items-center gap-3 text-xs sm:text-sm text-blue-50 font-medium">
                <div className="w-5 h-5 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                </div>
                <span>Instant Digital Patient ID Card Generation</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Subtle Brand Accent */}
      <div className="relative z-10 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-blue-100/70">
        <span>© 2026 CuraHealth Clinic</span>
        <span className="font-semibold text-white/90">Accredited Health Network</span>
      </div>
    </div>
  );
};
