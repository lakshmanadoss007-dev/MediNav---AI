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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
        <header className="flex items-center justify-between gap-3 pb-4 sm:pb-6 border-b border-slate-200/80 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3 sm:py-4 rounded-3xl shadow-xs">
          {/* Left: Mobile Menu Trigger + Brand Logo */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-2xl bg-sky-50 text-[#0284C7] hover:bg-sky-100 transition-colors cursor-pointer border border-sky-100"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <MedNavLogo variant="full" size="md" />
          </div>

          {/* Center: Search Bar (Desktop) */}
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
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Compulsory 3 Languages Selector: English, Tamil, Hindi */}
            <div className="flex items-center p-0.5 sm:p-1 bg-slate-100 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2 sm:px-3 py-1 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer transition-all ${lang === 'en' ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-[#2563EB]'
                  }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('ta')}
                className={`px-2 sm:px-3 py-1 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer transition-all ${lang === 'ta' ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-[#2563EB]'
                  }`}
              >
                தமி
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('hi')}
                className={`px-2 sm:px-3 py-1 rounded-xl text-[11px] sm:text-xs font-bold cursor-pointer transition-all ${lang === 'hi' ? 'bg-[#2563EB] text-white shadow-xs' : 'text-slate-600 hover:text-[#2563EB]'
                  }`}
              >
                हिं
              </button>
            </div>

            {/* Notification Bell */}
            <div className="relative cursor-pointer p-1.5 sm:p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors">
              <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
              <span className="absolute top-1 sm:top-1.5 right-1 sm:right-1.5 w-2 h-2 rounded-full bg-[#2563EB]" />
            </div>

            {/* User Profile Pill */}
            <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-3 border-l border-slate-200">
              <img
                src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                alt={user?.full_name}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-blue-200"
              />
              <div className="text-left hidden sm:block">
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

        {/* Mobile Navigation Drawer Overlay */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden bg-slate-900/60 backdrop-blur-xs flex animate-in fade-in">
            <div className="w-4/5 max-w-xs bg-white h-full p-5 shadow-2xl flex flex-col justify-between overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <MedNavLogo variant="full" size="sm" />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-sky-50 border border-sky-100 flex items-center gap-3">
                  <img
                    src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'}
                    alt={user?.full_name}
                    className="w-10 h-10 rounded-full object-cover border-2 border-sky-200"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900">{user?.full_name}</div>
                    <div className="text-[10px] text-[#0284C7] font-semibold capitalize">{user?.role === 'doctor' ? 'Medical Doctor' : 'Patient'}</div>
                  </div>
                </div>

                <nav className="space-y-2">
                  {currentRole === 'doctor'
                    ? doctorSidebar.map((item) => {
                        const isSelected = doctorTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setDoctorTab(item.id as DoctorTab);
                              setMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl font-bold text-xs transition-all text-left ${
                              isSelected
                                ? 'bg-[#0284C7] text-white shadow-xs'
                                : 'bg-slate-50 text-slate-700 hover:bg-sky-50'
                            }`}
                          >
                            {item.icon}
                            <span>{item.label}</span>
                          </button>
                        );
                      })
                    : patientSidebar.map((item) => {
                        const isSelected = patientTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setPatientTab(item.id as PatientTab);
                              setMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl font-bold text-xs transition-all text-left ${
                              isSelected
                                ? 'bg-[#0284C7] text-white shadow-xs'
                                : 'bg-slate-50 text-slate-700 hover:bg-sky-50'
                            }`}
                          >
                            {item.icon}
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                </nav>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-rose-600 bg-rose-50 rounded-2xl"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{copy.nav.logout}</span>
                </button>
              </div>
            </div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Dashboard Body Grid: Sidebar Left + Content Right */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 pt-4 sm:pt-6 flex-1 items-start pb-20 md:pb-0">
          {/* Sidebar (Desktop Left) */}
          <aside className="hidden md:block md:col-span-4 lg:col-span-3 space-y-4">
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
          <main className="md:col-span-8 lg:col-span-9 w-full min-w-0">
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

        {/* Mobile Bottom Navigation Bar (Patient & Doctor Quick Access on Small Screens) */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-3 py-2 flex items-center justify-around shadow-lg">
          {currentRole === 'doctor' ? (
            <>
              <button
                type="button"
                onClick={() => setDoctorTab('overview')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  doctorTab === 'overview' ? 'text-[#0284C7]' : 'text-slate-500'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => setDoctorTab('consultations')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  doctorTab === 'consultations' ? 'text-[#0284C7]' : 'text-slate-500'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span>Appointments</span>
              </button>
              <button
                type="button"
                onClick={() => setDoctorTab('camps')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  doctorTab === 'camps' ? 'text-[#0284C7]' : 'text-slate-500'
                }`}
              >
                <Tent className="w-4 h-4" />
                <span>Camps</span>
              </button>
              <button
                type="button"
                onClick={() => setDoctorTab('reviews')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  doctorTab === 'reviews' ? 'text-[#0284C7]' : 'text-slate-500'
                }`}
              >
                <Star className="w-4 h-4" />
                <span>Reviews</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPatientTab('overview')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  patientTab === 'overview' ? 'text-[#0284C7]' : 'text-slate-500'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => setPatientTab('nearbyHospitals')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  patientTab === 'nearbyHospitals' ? 'text-[#0284C7]' : 'text-slate-500'
                }`}
              >
                <MapPin className="w-4 h-4" />
                <span>Hospitals</span>
              </button>
              <button
                type="button"
                onClick={() => setPatientTab('doctors')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  patientTab === 'doctors' ? 'text-[#0284C7]' : 'text-slate-500'
                }`}
              >
                <Stethoscope className="w-4 h-4" />
                <span>Doctors</span>
              </button>
              <button
                type="button"
                onClick={() => setPatientTab('aiAssistant')}
                className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                  patientTab === 'aiAssistant' ? 'text-[#16A34A]' : 'text-slate-500'
                }`}
              >
                <Bot className="w-4 h-4" />
                <span>AI Assist</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="flex flex-col items-center gap-0.5 text-[10px] font-bold text-slate-500"
              >
                <Menu className="w-4 h-4" />
                <span>More</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
