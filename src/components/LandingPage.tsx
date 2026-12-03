import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Bot,
  Calendar,
  Bell,
  Lock,
  Star,
  ArrowRight,
  Stethoscope,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Menu,
  X,
  HeartPulse,
  Clock,
  Globe,
  Mail,
  Phone,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { FloatingMedicalChatbot } from './FloatingMedicalChatbot';

export interface LandingPageProps {
  onNavigateLogin?: () => void;
  onNavigateRegister?: () => void;
  onExplorePortal?: () => void;
}

export interface LandingDoctorDto {
  id: string;
  fullName: string;
  specialty: string;
}

export interface LandingDoctorsPageResult {
  data: LandingDoctorDto[];
  totalItems: number;
  pageNumber: number;
  pageSize: number;
}

const LANDING_DOCTORS_ENDPOINTS = [
  '/api/LandingPage/doctors?pageNumber=1&pageSize=3',
  'https://localhost:7257/api/LandingPage/doctors?pageNumber=1&pageSize=3',
];

const CORE_FEATURES = [
  {
    id: 'ai-assistant',
    badge: '🤖 24/7 Clinical Guidance',
    title: 'Smart Health Assistant',
    description:
      'Available 24/7 for instant health guidance, symptom checks, and compassionate care insights whenever you need support.',
    icon: Bot,
    accentClass: 'bg-teal-50 text-[#0f766e] border-teal-200/80',
  },
  {
    id: 'smart-appointments',
    badge: '📅 Instant Booking',
    title: 'Smart Appointments',
    description:
      'Seamless booking and scheduling with top-rated specialists across clinics without phone wait times or paperwork.',
    icon: Calendar,
    accentClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
  {
    id: 'automated-notifications',
    badge: '🔔 Timely Alerts',
    title: 'Automated Notifications',
    description:
      'Timely appointment reminders, instant checkup notifications, and direct updates for your virtual consultations.',
    icon: Bell,
    accentClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  {
    id: 'secure-records',
    badge: '🔒 HIPAA-Grade Privacy',
    title: 'Secure Records',
    description:
      'Safe and private patient history, digital prescriptions, lab reports, and medical imaging accessible anytime.',
    icon: Lock,
    accentClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
];

/**
 * 1. Navigation Bar (Navbar) Sub-component
 */
const LandingNavbar: React.FC<{
  onLoginClick: () => void;
  onRegisterClick: () => void;
}> = ({ onLoginClick, onRegisterClick }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Logo: "CuraHealth" with a medical cross icon */}
        <a
          href="#home"
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#0f766e] group-hover:bg-teal-800 text-white flex items-center justify-center shadow-md shadow-teal-900/15 transition-all group-hover:scale-105">
            <Plus className="w-6 h-6 stroke-[3]" />
          </div>
          <div>
            <span className="text-xl font-black tracking-tight text-slate-900">
              Cura<span className="text-[#0f766e]">Health</span>
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 -mt-0.5">
              Telehealth Platform
            </span>
          </div>
        </a>

        {/* Navigation Links: Home, Features, Doctors */}
        <nav className="hidden md:flex items-center gap-8">
          <a
            href="#home"
            className="text-sm font-bold text-slate-700 hover:text-[#0f766e] transition-colors"
          >
            Home
          </a>
          <a
            href="#features"
            className="text-sm font-bold text-slate-700 hover:text-[#0f766e] transition-colors"
          >
            Features
          </a>
          <a
            href="#doctors"
            className="text-sm font-bold text-slate-700 hover:text-[#0f766e] transition-colors"
          >
            Doctors
          </a>
        </nav>

        {/* CTA Buttons: "Login" and "Register" styled distinctively */}
        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={onLoginClick}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-[#0f766e] bg-teal-50/80 hover:bg-teal-100/80 border border-teal-200/80 transition-all hover:-translate-y-0.5 cursor-pointer"
          >
            Login
          </button>
          <button
            type="button"
            onClick={onRegisterClick}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#0f766e] hover:bg-teal-800 shadow-md shadow-teal-900/15 transition-all hover:-translate-y-0.5 cursor-pointer flex items-center gap-1.5"
          >
            <span>Register</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden p-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 pt-3 pb-6 space-y-4">
          <div className="flex flex-col space-y-2">
            <a
              href="#home"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl text-sm font-bold text-slate-700 hover:bg-teal-50 hover:text-[#0f766e]"
            >
              Home
            </a>
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl text-sm font-bold text-slate-700 hover:bg-teal-50 hover:text-[#0f766e]"
            >
              Features
            </a>
            <a
              href="#doctors"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl text-sm font-bold text-slate-700 hover:bg-teal-50 hover:text-[#0f766e]"
            >
              Doctors
            </a>
          </div>
          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onLoginClick();
              }}
              className="w-full py-2.5 rounded-xl text-sm font-bold text-[#0f766e] bg-teal-50 border border-teal-200 cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onRegisterClick();
              }}
              className="w-full py-2.5 rounded-xl text-sm font-bold text-white bg-[#0f766e] hover:bg-teal-800 shadow-sm cursor-pointer"
            >
              Register
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

/**
 * 2. Hero Section Sub-component
 */
const HeroSection: React.FC<{
  onFindDoctorClick: () => void;
  onTryAiAssistantClick: () => void;
}> = ({ onFindDoctorClick, onTryAiAssistantClick }) => {
  return (
    <section
      id="home"
      className="relative overflow-hidden bg-gradient-to-b from-teal-50/50 via-sky-50/30 to-white pt-10 pb-20 lg:pt-16 lg:pb-28"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Column: Headline, Subheadline, CTA Buttons & Trust Metrics */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-100/80 border border-teal-200 text-[#0f766e] text-xs font-extrabold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Next-Generation Telehealth & AI Clinical Care</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.12]">
              Smart Healthcare,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#0f766e] via-teal-600 to-sky-600">
                Anytime, Anywhere
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed font-medium">
              Experience effortless appointment booking with board-certified doctors, instant 24/7 AI-powered medical guidance, and encrypted digital health records—all in one unified platform.
            </p>

            {/* Primary & Secondary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <button
                type="button"
                onClick={onFindDoctorClick}
                className="w-full sm:w-auto px-7 py-4 rounded-2xl text-sm sm:text-base font-extrabold text-white bg-[#0f766e] hover:bg-teal-800 shadow-xl shadow-teal-900/20 transition-all hover:-translate-y-1 flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Stethoscope className="w-5 h-5" />
                <span>Find a Doctor</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onTryAiAssistantClick}
                className="w-full sm:w-auto px-7 py-4 rounded-2xl text-sm sm:text-base font-extrabold text-[#0f766e] bg-white hover:bg-teal-50/80 border-2 border-[#0f766e]/25 hover:border-[#0f766e] shadow-sm transition-all hover:-translate-y-1 flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Bot className="w-5 h-5 text-[#0f766e]" />
                <span>Try AI Assistant</span>
              </button>
            </div>

            {/* Key Platform Highlights */}
            <div className="pt-6 border-t border-slate-200/80 grid grid-cols-3 gap-4 max-w-lg mx-auto lg:mx-0">
              <div>
                <p className="text-2xl sm:text-3xl font-black text-slate-900">24/7</p>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  AI Health Support
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-black text-[#0f766e]">150+</p>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  Verified Specialists
                </p>
              </div>
              <div>
                {/* Patient satisfaction metric reflecting verified care quality and positive clinical outcomes */}
                <p className="text-2xl sm:text-3xl font-black text-slate-900">99.4%</p>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">
                  Patient Satisfaction
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Visual Showcase of a Smiling Doctor */}
          <div className="lg:col-span-5 relative">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              {/* Decorative Backdrop Glow */}
              <div className="absolute -inset-4 bg-gradient-to-tr from-[#0f766e]/20 via-teal-400/15 to-sky-400/20 rounded-[36px] blur-2xl -z-10" />

              {/* Main Doctor Portrait Card */}
              <div className="relative rounded-3xl overflow-hidden border-4 border-white shadow-2xl bg-slate-100">
                <img
                  src="https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=1000&q=85"
                  alt="Smiling CuraHealth Doctor ready for consultation"
                  className="w-full h-[420px] sm:h-[460px] object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/15 to-transparent" />

                {/* Bottom Overlay Info inside Image */}
                <div className="absolute bottom-5 left-5 right-5 text-white flex items-end justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/90 text-white mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                      Live Telehealth Ready
                    </span>
                    <h3 className="text-lg font-extrabold">
                      Accredited Medical Specialists
                    </h3>
                    <p className="text-xs text-slate-200">
                      Instant video/chat consultations & digital prescriptions
                    </p>
                  </div>
                  <div className="bg-white/15 backdrop-blur-md border border-white/25 rounded-2xl p-3 text-center shrink-0">
                    <div className="flex items-center justify-center gap-1 text-amber-400 font-black text-sm">
                      <Star className="w-4 h-4 fill-amber-400" />
                      <span>4.9</span>
                    </div>
                    <span className="text-[10px] text-slate-200 block mt-0.5">
                      2,400+ Reviews
                    </span>
                  </div>
                </div>
              </div>

              {/* Floating Badge Top-Left */}
              <div className="hidden sm:flex absolute -top-5 -left-6 bg-white rounded-2xl p-3.5 shadow-xl border border-slate-100 items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0f766e] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-900">
                    HIPAA-Compliant Security
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    End-to-End Encrypted Records
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/**
 * 3. Features Section Sub-component
 */
const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-14">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-[#0f766e] text-xs font-bold uppercase tracking-wider">
            <HeartPulse className="w-3.5 h-3.5" />
            <span>System Capabilities</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Built for Modern Patient Care
          </h2>
          <p className="text-sm sm:text-base text-slate-500 leading-relaxed">
            Our integrated healthcare ecosystem combines real-time clinical communication with intelligent automation to make every step of your care journey simple and secure.
          </p>
        </div>

        {/* 4 Core Feature Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {CORE_FEATURES.map((feature) => {
            const IconComponent = feature.icon;
            return (
              <div
                key={feature.id}
                className="group bg-slate-50/70 hover:bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 hover:border-[#0f766e]/40 shadow-xs hover:shadow-xl hover:shadow-teal-900/5 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-110 ${feature.accentClass}`}
                    >
                      <IconComponent className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 bg-white px-2.5 py-1 rounded-full border border-slate-200/80">
                      {feature.badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-[#0f766e] transition-colors">
                    {feature.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {feature.description}
                  </p>
                </div>

                <div className="pt-5 mt-6 border-t border-slate-200/60 flex items-center gap-1.5 text-xs font-bold text-[#0f766e]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Active Platform Feature</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

/**
 * 4. Top Specialists (Doctors Section) Sub-component
 * Fetches featured doctors dynamically from GET /api/LandingPage/doctors?pageNumber=1&pageSize=3
 * Clicking on "Book Appointment" or anywhere on the doctor card redirects to `/login`
 */
const TopSpecialistsSection: React.FC<{
  onDoctorCardRedirectToLogin: (doctor: LandingDoctorDto) => void;
}> = ({ onDoctorCardRedirectToLogin }) => {
  const [doctors, setDoctors] = useState<LandingDoctorDto[]>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFeaturedDoctors = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);

    try {
      let fetchedResult: LandingDoctorsPageResult | null = null;
      let lastErrorMsg = 'Unable to load featured specialists at the moment.';

      for (const endpoint of LANDING_DOCTORS_ENDPOINTS) {
        try {
          const response = await fetch(endpoint, {
            method: 'GET',
            headers: {
              Accept: 'application/json',
            },
            signal,
          });

          if (!response.ok) {
            lastErrorMsg = `Unable to retrieve specialists (Status ${response.status}).`;
            continue;
          }

          const contentType = response.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) {
            // Skip non-JSON responses (e.g., dev SPA fallback HTML)
            continue;
          }

          const json = await response.json();
          if (json && Array.isArray(json.data)) {
            fetchedResult = {
              data: json.data.map((item: any) => ({
                id: String(item.id ?? item.Id ?? ''),
                fullName: String(item.fullName ?? item.FullName ?? 'Medical Specialist'),
                specialty: String(item.specialty ?? item.Specialty ?? 'General Medicine'),
              })),
              totalItems: Number(json.totalItems ?? json.TotalItems ?? json.data.length),
              pageNumber: Number(json.pageNumber ?? json.PageNumber ?? 1),
              pageSize: Number(json.pageSize ?? json.PageSize ?? 3),
            };
            break;
          }
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
          lastErrorMsg = err?.message || 'Unable to connect to the server.';
        }
      }

      if (fetchedResult) {
        setDoctors(fetchedResult.data);
        setTotalItems(fetchedResult.totalItems);
      } else {
        setError(lastErrorMsg);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setError('We could not load our featured doctors right now. Please try again later.');
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchFeaturedDoctors(controller.signal);
    return () => controller.abort();
  }, [fetchFeaturedDoctors]);

  return (
    <section
      id="doctors"
      className="py-20 bg-gradient-to-b from-slate-50/90 to-white border-t border-slate-200/70"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-[#0f766e] text-xs font-bold uppercase tracking-wider">
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Top Specialists</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Meet Our Board-Certified Doctors
            </h2>
            <p className="text-sm sm:text-base text-slate-500 max-w-2xl">
              Select any specialist below to book an in-person or virtual consultation. Sign in to your patient account to confirm your preferred time slot.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-[#0f766e] bg-teal-50 px-4 py-2.5 rounded-xl border border-teal-200/80 self-start md:self-auto">
            <Clock className="w-4 h-4" />
            <span>
              {totalItems > 0
                ? `${totalItems} Verified Specialists Available`
                : 'Instant Online Booking Confirmation'}
            </span>
          </div>
        </div>

        {/* Loading State: Skeleton Cards */}
        {isLoading ? (
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
            aria-label="Loading featured doctors"
          >
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-xs animate-pulse flex flex-col justify-between"
              >
                <div>
                  <div className="h-56 bg-slate-200/80" />
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-2/3 bg-slate-200 rounded-lg" />
                    <div className="h-4 w-1/2 bg-teal-100 rounded-lg" />
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div className="h-3 w-24 bg-slate-200 rounded" />
                      <div className="h-3 w-16 bg-slate-200 rounded" />
                    </div>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <div className="h-10 w-full bg-slate-200 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          /* Polite Error Fallback */
          <div className="bg-white rounded-3xl border border-slate-200/90 p-8 sm:p-10 text-center max-w-xl mx-auto shadow-xs space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200/80 text-[#0f766e] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-slate-900">
                Specialists Directory Temporarily Unavailable
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                {error} Please try refreshing or sign in to browse all available doctors inside the patient portal.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => fetchFeaturedDoctors()}
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold text-[#0f766e] bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-all inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onDoctorCardRedirectToLogin({
                    id: 'portal',
                    fullName: 'Featured Specialist',
                    specialty: 'General Medicine',
                  })
                }
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#0f766e] hover:bg-teal-800 shadow-sm transition-all inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Sign In to Browse Doctors</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : doctors.length === 0 ? (
          /* Polite Empty State */
          <div className="bg-white rounded-3xl border border-slate-200/90 p-8 sm:p-10 text-center max-w-xl mx-auto shadow-xs space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200/80 text-[#0f766e] flex items-center justify-center mx-auto">
              <Stethoscope className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              No Featured Doctors Available Yet
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              Please check back shortly or sign in to view the full medical directory.
            </p>
          </div>
        ) : (
          /* Grid of Dynamic Doctor Cards from API */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.map((doctor) => {
              const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                doctor.fullName
              )}&background=0f766e&color=fff&size=256`;

              return (
                <div
                  key={doctor.id}
                  onClick={() => onDoctorCardRedirectToLogin(doctor)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onDoctorCardRedirectToLogin(doctor);
                    }
                  }}
                  className="group bg-white rounded-3xl overflow-hidden border border-slate-200/90 hover:border-[#0f766e] shadow-xs hover:shadow-xl hover:shadow-teal-900/10 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between cursor-pointer text-left"
                >
                  <div>
                    {/* Doctor Avatar Placeholder Container */}
                    <div className="relative h-56 bg-gradient-to-br from-teal-700 via-[#0f766e] to-sky-700 overflow-hidden flex items-center justify-center">
                      <img
                        src={avatarUrl}
                        alt={doctor.fullName}
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 backdrop-blur-xs text-[#0f766e] shadow-xs">
                          Available for Booking
                        </span>
                      </div>
                      <div className="absolute top-3 right-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-slate-900/80 backdrop-blur-xs text-white">
                          <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                          <span>Verified</span>
                        </span>
                      </div>
                    </div>

                    {/* Doctor Details */}
                    <div className="p-5 space-y-2.5">
                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-[#0f766e] transition-colors truncate">
                          {doctor.fullName}
                        </h3>
                        <p className="text-xs font-bold text-[#0f766e] mt-0.5 truncate">
                          {doctor.specialty}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Stethoscope className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span>Telehealth & Clinic</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>Top Rated</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Book Appointment Button */}
                  <div className="px-5 pb-5 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDoctorCardRedirectToLogin(doctor);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-extrabold text-white bg-[#0f766e] group-hover:bg-teal-800 shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Book Appointment</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

/**
 * 5. Footer Sub-component
 */
const LandingFooter: React.FC<{
  onLoginClick: () => void;
  onRegisterClick: () => void;
}> = ({ onLoginClick, onRegisterClick }) => {
  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
          {/* Brand Column */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0f766e] text-white flex items-center justify-center">
                <Plus className="w-5 h-5 stroke-[3]" />
              </div>
              <span className="text-lg font-black text-white tracking-tight">
                Cura<span className="text-teal-400">Health</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed">
              CuraHealth is a trusted digital healthcare and telehealth platform connecting patients with board-certified specialists, live online consultations, private medical records, and 24/7 smart health guidance.
            </p>
          </div>

          {/* Quick Navigation */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Platform
            </h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <a href="#home" className="hover:text-teal-400 transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-teal-400 transition-colors">
                  System Features
                </a>
              </li>
              <li>
                <a href="#doctors" className="hover:text-teal-400 transition-colors">
                  Top Specialists
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="hover:text-teal-400 transition-colors cursor-pointer"
                >
                  Patient & Doctor Login
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="hover:text-teal-400 transition-colors cursor-pointer"
                >
                  Create Account
                </button>
              </li>
            </ul>
          </div>

          {/* Legal & Contact */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Privacy & Contact
            </h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <a href="#privacy" className="hover:text-teal-400 transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#terms" className="hover:text-teal-400 transition-colors">
                  Terms of Service
                </a>
              </li>
              <li className="flex items-center gap-2 pt-1">
                <Mail className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span>support@curahealth.med</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span>+1 (800) 555-CURA</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Social Links */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          {/* Official copyright attribution and platform compliance notice */}
          <p>© {new Date().getFullYear()} CuraHealth Telehealth Platform. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <a
              href="#privacy"
              className="hover:text-slate-300 transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="#security"
              className="hover:text-slate-300 transition-colors"
            >
              HIPAA Compliance
            </a>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-300 transition-colors flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Social</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

/**
 * Main LandingPage Component
 */
export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigateLogin,
  onNavigateRegister,
}) => {
  // Redirects user to `/login` route and triggers login handler
  const handleRedirectToLogin = () => {
    try {
      window.history.pushState({}, '', '/login');
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch {
      // ignore history errors in sandboxed iframes
    }

    if (onNavigateLogin) {
      onNavigateLogin();
    }
  };

  const handleRedirectToRegister = () => {
    try {
      window.history.pushState({}, '', '/register');
      window.dispatchEvent(new PopStateEvent('popstate'));
    } catch {
      // ignore
    }

    if (onNavigateRegister) {
      onNavigateRegister();
    } else if (onNavigateLogin) {
      onNavigateLogin();
    }
  };

  const handleFindDoctorScroll = () => {
    const doctorsEl = document.getElementById('doctors');
    if (doctorsEl) {
      doctorsEl.scrollIntoView({ behavior: 'smooth' });
    } else {
      handleRedirectToLogin();
    }
  };

  const handleOpenAiChatbot = () => {
    window.dispatchEvent(new CustomEvent('open-medical-chatbot'));
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-[#0f766e] selection:text-white">
      {/* 1. Navigation Bar */}
      <LandingNavbar
        onLoginClick={handleRedirectToLogin}
        onRegisterClick={handleRedirectToRegister}
      />

      {/* Main Content */}
      <main className="flex-1">
        {/* 2. Hero Section */}
        <HeroSection
          onFindDoctorClick={handleFindDoctorScroll}
          onTryAiAssistantClick={handleOpenAiChatbot}
        />

        {/* 3. Features Section */}
        <FeaturesSection />

        {/* 4. Top Specialists (Doctors Section) */}
        <TopSpecialistsSection
          onDoctorCardRedirectToLogin={() => handleRedirectToLogin()}
        />
      </main>

      {/* 5. Footer */}
      <LandingFooter
        onLoginClick={handleRedirectToLogin}
        onRegisterClick={handleRedirectToRegister}
      />

      {/* 6. Global Component Integration: Floating AI Chatbot accessible without login */}
      <FloatingMedicalChatbot />
    </div>
  );
};

export default LandingPage;
