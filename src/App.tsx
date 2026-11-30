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
  Star,
  Baby,
  ShieldAlert,
} from 'lucide-react';
import { AuthUser, Language } from './types';
import { apiFetch, setStoredToken } from './lib/api';
import { t } from './i18n';
import { PatientDashboard, PatientTab } from './components/PatientDashboard';
import { DoctorDashboard, DoctorTab } from './components/DoctorDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { MedNavLogo } from './components/MedNavLogo';
import { useAuth } from './context/AuthContext';

export function App() {
  const { user: authUser, logout: authLogout } = useAuth();
  const [lang, setLang] = useState<Language>('en');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [helplineNumber, setHelplineNumber] = useState('+91-1800-425-6336');

  // Navigation states
  const [patientTab, setPatientTab] = useState<PatientTab>('overview');
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('overview');

  // Sync Supabase AuthContext user
  useEffect(() => {
    if (authUser) {
      setUser(authUser);
      if (authUser.preferred_language) {
        setLang(authUser.preferred_language);
      }
    }
  }, [authUser]);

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
    await authLogout();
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

  // Navigation Items for Patient matching Requirements
  const patientSidebar = [
    { id: 'overview', label: copy.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'nearbyHospitals', label: 'Nearby Hospitals & Map', icon: <MapPin className="w-4 h-4 text-[#2563EB]" /> },
    { id: 'appointments', label: copy.nav.appointment, icon: <Calendar className="w-4 h-4" /> },
    { id: 'doctors', label: copy.nav.doctors, icon: <Stethoscope className="w-4 h-4" /> },
    { id: 'bodyParts', label: copy.nav.bodyParts || 'Body Part Selection', icon: <Activity className="w-4 h-4" /> },
    { id: 'records', label: copy.nav.records, icon: <FileText className="w-4 h-4" /> },
    { id: 'aiAssistant', label: copy.nav.chatbot || 'AI Health Assistant', icon: <Bot className="w-4 h-4 text-[#16A34A]" /> },
    { id: 'community', label: copy.nav.community, icon: <HeartHandshake className="w-4 h-4" /> },
  ];

  // Cleaned Doctor Sidebar matching Updated Workflow Requirements
  const doctorSidebar = [
    { id: 'overview', label: copy.nav.docOverview, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'consultations', label: 'Upcoming Consultations', icon: <Calendar className="w-4 h-4" /> },
    { id: 'camps', label: copy.nav.docCamps, icon: <Tent className="w-4 h-4" /> },
    { id: 'reviews', label: copy.nav.docReviews || 'Reviews', icon: <Star className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#334155] flex flex-col font-sans">
      {/* Top Emergency Notice */}
      <div className="bg-[#2563EB] text-white text-xs font-semibold py-1.5 px-4 text-center tracking-wide shadow-xs flex items-center justify-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>{copy.emergencyBanner}</span>
      </div>

      {/* Main Container */}
      <div className="max-w-[1440px] mx-auto w-full p-4 sm:p-6 lg:p-8 flex-1 flex flex-col">
        {/* Top Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-6 py-4 rounded-3xl shadow-xs">
          {/* Brand Logo & Name */}
          <MedNavLogo variant="full" size="md" />

          {/* Center: Search Bar */}
          <div className="relative flex-1 max-w-md hidden lg:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-[#2563EB] focus:bg-white shadow-2xs transition-all"
            />
          </div>

          {/* Right: Language Selector + Notification + User Avatar & Role */}
          <div className="flex items-center gap-4">
            {/* Compulsory 3 Languages Selector: English, Tamil, Hindi */}
            <div className="flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all ${lang === 'en' ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-[#2563EB]'
                  }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ta')}
                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all ${lang === 'ta' ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-[#2563EB]'
                  }`}
              >
                தமிழ்
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('hi')}
                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all ${lang === 'hi' ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-[#2563EB]'
                  }`}
              >
                हिंदी
              </button>
            </div>

            {/* Notification Bell */}
            <div className="relative cursor-pointer p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors">
              <Bell className="w-5 h-5 text-slate-600" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#2563EB]" />
            </div>

            {/* User Profile Pill */}
            <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
              <img
                src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                alt={user?.full_name}
                className="w-10 h-10 rounded-full object-cover border-2 border-blue-200"
              />
              <div className="text-left hidden md:block">
                <div className="text-xs font-extrabold text-slate-900 leading-tight">
                  {user?.full_name || 'Masud Rana'}
                </div>
                <div className="text-[11px] text-[#2563EB] capitalize font-bold">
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
            <nav className="space-y-2.5">
              {currentRole === 'doctor'
                ? doctorSidebar.map((item) => {
                  const isSelected = doctorTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDoctorTab(item.id as DoctorTab)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-xs transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-md shadow-sky-500/20 translate-x-1'
                          : 'bg-white text-slate-700 border-slate-200/90 hover:border-sky-300 hover:bg-sky-50/60 shadow-xs'
                      }`}
                    >
                      <div className={`p-1.5 rounded-xl ${isSelected ? 'bg-white/20 text-white' : 'bg-sky-50 text-[#0284C7]'}`}>
                        {item.icon}
                      </div>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })
                : patientSidebar.map((item) => {
                  const isSelected = patientTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPatientTab(item.id as PatientTab)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-xs transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-md shadow-sky-500/20 translate-x-1'
                          : 'bg-white text-slate-700 border-slate-200/90 hover:border-sky-300 hover:bg-sky-50/60 shadow-xs'
                      }`}
                    >
                      <div className={`p-1.5 rounded-xl ${isSelected ? 'bg-white/20 text-white' : 'bg-sky-50 text-[#0284C7]'}`}>
                        {item.icon}
                      </div>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}

              {/* Log Out */}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 text-xs font-bold text-rose-600 bg-white border border-rose-200/80 hover:bg-rose-50 hover:border-rose-300 rounded-2xl cursor-pointer shadow-xs transition-all mt-3"
              >
                <div className="p-1.5 rounded-xl bg-rose-50 text-rose-600">
                  <LogOut className="w-4 h-4" />
                </div>
                <span>{copy.nav.logout}</span>
              </button>
            </nav>
          </aside>

          {/* Main Dashboard Display (Right Area) */}
          <main className="md:col-span-9 lg:col-span-10">
            {currentRole === 'admin' ? (
              <AdminDashboard lang={lang} />
            ) : currentRole === 'doctor' ? (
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
