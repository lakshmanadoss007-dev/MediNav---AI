import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  Camera,
  FileText,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PhoneCall,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
  Plus,
  Briefcase,
  Settings,
  Calendar,
  Building,
  Activity,
  FolderOpen,
  PieChart as PieIcon,
  Tent,
} from 'lucide-react';
import { AuthUser, Language } from './types';
import { apiFetch, setStoredToken } from './lib/api';
import { t } from './i18n';
import { PatientDashboard, PatientTab } from './components/PatientDashboard';
import { DoctorDashboard, DoctorTab } from './components/DoctorDashboard';
import { AuthModal } from './components/AuthModal';

export function App() {
  const [lang, setLang] = useState<Language>('en');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [helplineNumber, setHelplineNumber] = useState('+91-1800-425-6336');

  // Navigation states
  const [patientTab, setPatientTab] = useState<PatientTab>('overview');
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('overview');

  const copy = t(lang);

  // Preserve selected language across reloads
  useEffect(() => {
    const savedLang = localStorage.getItem('mednav_lang') as Language;
    if (savedLang && (savedLang === 'en' || savedLang === 'ta' || savedLang === 'hi')) {
      setLang(savedLang);
    }
  }, []);

  const handleLanguageChange = async (newLang: Language) => {
    setLang(newLang);
    localStorage.setItem('mednav_lang', newLang);
    if (user) {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ preferredLanguage: newLang }),
      }).catch(() => { });
    }
  };

  // Check authentication on initial mount
  useEffect(() => {
    void (async () => {
      try {
        const [meRes, cfgRes] = await Promise.all([
          apiFetch<{ user: AuthUser | null }>('/api/auth/me'),
          apiFetch<{ ivrPhoneNumber: string }>('/api/config/integrations'),
        ]);
        if (meRes.user) {
          setUser(meRes.user);
          if (meRes.user.preferred_language) {
            setLang(meRes.user.preferred_language);
            localStorage.setItem('mednav_lang', meRes.user.preferred_language);
          }
        }
        if (cfgRes.ivrPhoneNumber) {
          setHelplineNumber(cfgRes.ivrPhoneNumber);
        }
      } catch {
        // Unauthenticated
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => { });
    setStoredToken(null);
    setUser(null);
    setPatientTab('overview');
    setDoctorTab('overview');
  };

  // If not authenticated, ALWAYS show Auth Page First!
  if (authChecked && !user) {
    return (
      <AuthModal
        open={true}
        lang={lang}
        onLanguageChange={handleLanguageChange}
        onAuthenticated={(authUser) => {
          setUser(authUser);
          if (authUser.preferred_language) {
            setLang(authUser.preferred_language);
            localStorage.setItem('mednav_lang', authUser.preferred_language);
          }
        }}
      />
    );
  }

  const currentRole = user?.role || 'patient';

  // Navigation Items for Patient matching Reference Dashboard Sidebar
  const patientSidebar = [
    { id: 'overview', label: copy.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'records', label: copy.nav.appointment, icon: <Calendar className="w-4 h-4" /> },
    { id: 'doctorsMap', label: copy.nav.departments, icon: <Building className="w-4 h-4" /> },
    { id: 'doctorsMap', label: copy.nav.doctors, icon: <Stethoscope className="w-4 h-4" /> },
    { id: 'reporting', label: copy.nav.reporting, icon: <Camera className="w-4 h-4" /> },
    { id: 'chatbot', label: copy.nav.chatbot, icon: <Bot className="w-4 h-4" /> },
    { id: 'records', label: copy.nav.records, icon: <FileText className="w-4 h-4" /> },
    { id: 'community', label: copy.nav.community, icon: <HeartHandshake className="w-4 h-4" /> },
  ];

  // Complete 15 Sidebar Items for Doctor
  const doctorSidebar = [
    { id: 'overview', label: copy.nav.docOverview, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'assignments', label: copy.nav.docAssignments, icon: <Briefcase className="w-4 h-4" /> },
    { id: 'departments', label: copy.nav.docDepartments, icon: <Building className="w-4 h-4" /> },
    { id: 'doctors', label: copy.nav.docDoctors, icon: <Stethoscope className="w-4 h-4" /> },
    { id: 'clinics', label: copy.nav.docClinics, icon: <MapPin className="w-4 h-4" /> },
    { id: 'symptoms', label: copy.nav.docSymptoms, icon: <Activity className="w-4 h-4" /> },
    { id: 'patients', label: copy.nav.docPatients, icon: <Users className="w-4 h-4" /> },
    { id: 'reports', label: copy.nav.docReports, icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'consultations', label: copy.nav.docConsultations, icon: <Calendar className="w-4 h-4" /> },
    { id: 'profile', label: copy.nav.docProfile, icon: <UserCheck className="w-4 h-4" /> },
    { id: 'schedule', label: copy.nav.docSchedule, icon: <Calendar className="w-4 h-4" /> },
    { id: 'community', label: copy.nav.docCommunity, icon: <HeartHandshake className="w-4 h-4" /> },
    { id: 'camps', label: copy.nav.docCamps, icon: <Tent className="w-4 h-4" /> },
    { id: 'analytics', label: copy.nav.docAnalytics, icon: <PieIcon className="w-4 h-4" /> },
    { id: 'settings', label: copy.nav.docSettings, icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F0F9FF] text-[#0F172A] flex flex-col font-sans">
      {/* Top Emergency Notice */}
      <div className="bg-[#0284C7] text-white text-xs font-semibold py-1.5 px-4 text-center tracking-wide shadow-xs flex items-center justify-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>{copy.emergencyBanner}</span>
      </div>

      {/* Main Container */}
      <div className="max-w-[1440px] mx-auto w-full p-4 sm:p-6 lg:p-8 flex-1 flex flex-col">
        {/* Top Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-sky-100 bg-white/70 backdrop-blur-md px-6 py-4 rounded-2xl shadow-xs">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0284C7] flex items-center justify-center text-white shadow-md shadow-sky-500/25">
              <span className="font-black text-xl">+</span>
            </div>
            <div>
              <span className="text-xl font-black text-slate-900 tracking-tight">MedNav AI</span>
              <span className="text-xs text-sky-600 font-semibold ml-2">Smart Healthcare</span>
            </div>
          </div>

          {/* Center: Search Bar */}
          <div className="flex-1 max-w-md mx-4 relative hidden sm:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2 rounded-full bg-sky-50/50 border border-sky-200 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-[#0284C7] focus:bg-white shadow-2xs transition-all"
            />
          </div>

          {/* Right: Language Selector + Notification + User Avatar & Role */}
          <div className="flex items-center gap-4">
            {/* Compulsory 3 Languages Selector: English, Tamil, Hindi */}
            <div className="flex items-center p-1 bg-sky-50 rounded-xl border border-sky-100">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  lang === 'en' ? 'bg-[#0284C7] text-white shadow-xs' : 'text-slate-600 hover:text-[#0284C7]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ta')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  lang === 'ta' ? 'bg-[#0284C7] text-white shadow-xs' : 'text-slate-600 hover:text-[#0284C7]'
                }`}
              >
                தமிழ்
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('hi')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  lang === 'hi' ? 'bg-[#0284C7] text-white shadow-xs' : 'text-slate-600 hover:text-[#0284C7]'
                }`}
              >
                हिंदी
              </button>
            </div>

            {/* Notification Bell */}
            <div className="relative cursor-pointer p-2 rounded-full hover:bg-sky-50 text-slate-600 transition-colors">
              <Bell className="w-5 h-5 text-slate-600" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-sky-500" />
            </div>

            {/* User Profile Pill */}
            <div className="flex items-center gap-3 pl-3 border-l border-sky-100">
              <img
                src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                alt={user?.full_name}
                className="w-10 h-10 rounded-full object-cover border-2 border-sky-200"
              />
              <div className="text-left hidden md:block">
                <div className="text-xs font-extrabold text-slate-900 leading-tight">
                  {user?.full_name || 'Masud Rana'}
                </div>
                <div className="text-[11px] text-sky-600 capitalize font-bold">
                  {user?.role === 'doctor' ? 'Medical Doctor' : 'Patient'}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Body Grid: Sidebar Left + Content Right */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6 flex-1 items-start">
          {/* Sidebar (Left) */}
          <aside className="md:col-span-3 lg:col-span-2 space-y-4">
            <nav className="space-y-1 bg-white p-3 rounded-2xl border border-sky-100 shadow-xs">
              {currentRole === 'doctor'
                ? doctorSidebar.map((item) => {
                    const isSelected = doctorTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDoctorTab(item.id as DoctorTab)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                          isSelected ? 'ref-nav-active' : 'ref-nav-inactive'
                        }`}
                      >
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })
                : patientSidebar.map((item, idx) => {
                    const isSelected = patientTab === item.id && (idx === 0 || idx > 3);
                    return (
                      <button
                        key={`${item.id}-${idx}`}
                        type="button"
                        onClick={() => setPatientTab(item.id as PatientTab)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                          isSelected ? 'ref-nav-active' : 'ref-nav-inactive'
                        }`}
                      >
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}

              {/* Action: Register Patients (for Patient role) */}
              {currentRole === 'patient' && (
                <button
                  type="button"
                  onClick={() => setPatientTab('reporting')}
                  className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-sky-700 hover:text-sky-900 hover:bg-sky-50 rounded-xl cursor-pointer pt-3 border-t border-sky-100"
                >
                  <Plus className="w-4 h-4 text-[#0284C7]" />
                  <span>{copy.nav.registerPatients}</span>
                </button>
              )}

              {/* Log Out */}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer mt-2"
              >
                <LogOut className="w-4 h-4" />
                <span>{copy.nav.logout}</span>
              </button>
            </nav>
          </aside>

          {/* Main Dashboard Display (Right Area) */}
          <main className="md:col-span-9 lg:col-span-10">
            {currentRole === 'doctor' ? (
              <DoctorDashboard activeTab={doctorTab} onTabChange={setDoctorTab} lang={lang} />
            ) : (
              <PatientDashboard
                activeTab={patientTab}
                onTabChange={setPatientTab}
                lang={lang}
                user={user}
                searchQuery={searchQuery}
                helplineNumber={helplineNumber}
                onRequireAuth={() => { }}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
