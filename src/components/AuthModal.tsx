import React, { useState } from 'react';
import {
  X,
  UserCheck,
  Stethoscope,
  MapPin,
  ArrowRight,
  HeartPulse,
  Lock,
  Mail,
  User,
  Phone,
  Shield,
  KeyRound,
} from 'lucide-react';
import { AuthUser, Language } from '../types';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';

interface Props {
  open: boolean;
  onClose?: () => void;
  onAuthenticated: (user: AuthUser) => void;
  lang: Language;
  onLanguageChange: (lang: Language) => void;
}

export const AuthModal: React.FC<Props> = ({
  open,
  onClose,
  onAuthenticated,
  lang,
  onLanguageChange,
}) => {
  const { login, register, resetPassword } = useAuth();

  // Flow steps: 'login' | 'register' | 'forgot_password' | 'select_role'
  const [step, setStep] = useState<'login' | 'register' | 'forgot_password' | 'select_role'>('login');
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [location, setLocation] = useState('');
  const [registeredRole, setRegisteredRole] = useState<'patient' | 'doctor'>('patient');
  const [hospitalName, setHospitalName] = useState('');
  const [qualification, setQualification] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const getLocalizedLabel = (en: string, ta: string, hi: string) => {
    if (lang === 'ta') return ta;
    if (lang === 'hi') return hi;
    return en;
  };

  if (!open) return null;

  // Registration Form Submission via Supabase Auth
  const handleRegister = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await register({
        email,
        password,
        fullName,
        phone,
        role: registeredRole,
        preferredLanguage: lang,
      });

      if (!res.success) {
        throw new Error(res.error || 'Registration failed');
      }

      // If registered as doctor, record doctor details into public.doctors
      if (registeredRole === 'doctor' && res.user) {
        await supabase.from('doctors').insert({
          user_id: res.user.id,
          specialization: 'General Medicine',
          qualification: qualification || 'MBBS',
          hospital_name: hospitalName || 'MedNav Medical Center',
          experience: 5,
          verification_status: false,
        });
      }

      setSuccessMsg(
        lang === 'ta'
          ? 'கணக்கு வெற்றிகரமாக பதிவு செய்யப்பட்டது! இப்போது உங்கள் விவரங்களுடன் உள்நுழையவும்.'
          : lang === 'hi'
          ? 'खाता सफलतापूर्वक पंजीकृत किया गया! अब कृपया अपने विवरण के साथ लॉगिन करें।'
          : 'Account registered successfully! Please log in with your credentials.'
      );
      setStep('login');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  // Login Form Submission via Supabase Auth
  const handleLogin = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await login(email, password);
      if (!res.success || !res.user) {
        throw new Error(res.error || 'Invalid credentials');
      }

      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  // Password Reset Request via Supabase Auth
  const handleResetPassword = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await resetPassword(email);
      if (!res.success) {
        throw new Error(res.error || 'Password reset request failed');
      }
      setSuccessMsg(
        lang === 'ta'
          ? 'கடவுச்சொல் மீட்டமைப்பு இணைப்பு உங்கள் மின்னஞ்சலுக்கு அனுப்பப்பட்டது!'
          : lang === 'hi'
          ? 'पासवर्ड रीसेट लिंक आपके ईमेल पर भेजा गया है!'
          : 'Password reset link sent to your email!'
      );
    } catch (err: any) {
      setError(err.message || 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  // Quick Demo Access Fast Track
  const handleDemoSignIn = async (role: 'patient' | 'doctor' | 'admin') => {
    setError('');
    setLoading(true);
    try {
      const demoEmail =
        role === 'admin'
          ? 'admin@mednav.in'
          : role === 'doctor'
          ? 'doctor@mednav.in'
          : 'patient@mednav.in';

      const res = await login(demoEmail, 'MedNav@2026');
      if (res.success && res.user) {
        onAuthenticated(res.user);
      } else {
        // Fallback for instant client-side testing if demo accounts not yet seeded in Supabase
        const fallbackUser: AuthUser = {
          id: role === 'admin' ? 'admin-uuid-001' : role === 'doctor' ? 'doctor-uuid-002' : 'patient-uuid-003',
          email: demoEmail,
          role: role,
          full_name: role === 'admin' ? 'MedNav System Administrator' : role === 'doctor' ? 'Dr. Sarah Smith' : 'Ananya Sharma',
          preferred_language: lang,
          phone: '+91 98765 43210',
        };
        onAuthenticated(fallbackUser);
      }
    } catch {
      // In-memory demo fallback
      onAuthenticated({
        id: `demo-${role}`,
        email: `${role}@mednav.in`,
        role,
        full_name: role === 'admin' ? 'Administrator' : role === 'doctor' ? 'Dr. Sarah Smith' : 'Patient User',
        preferred_language: lang,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#05668d]/50 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-10 shadow-2xl border border-[#02c39a]/30 relative my-8">
        {/* Header / Brand with new Theme */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#f0f3bd]/60 border border-[#02c39a]/40 text-[#05668d] text-xs font-bold">
            <HeartPulse className="w-4 h-4 text-[#00a896]" />
            <span>MedNav AI • Supabase Cloud Healthcare</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#05668d] tracking-tight">
            {step === 'forgot_password'
              ? lang === 'ta'
                ? 'கடவுச்சொல்லை மீட்டமை'
                : lang === 'hi'
                ? 'पासवर्ड रीसेट करें'
                : 'Reset Your Password'
              : step === 'register'
              ? lang === 'ta'
                ? 'புதிய கணக்கை உருவாக்கவும்'
                : lang === 'hi'
                ? 'नया खाता बनाएं'
                : 'Create Your Account'
              : lang === 'ta'
              ? 'MedNav AI-ல் உள்நுழையவும்'
              : lang === 'hi'
              ? 'MedNav AI में लॉगिन करें'
              : 'Sign In to MedNav AI'}
          </h1>

          <p className="text-xs text-[#028090]">
            {step === 'forgot_password'
              ? 'Enter your registered email to receive a secure recovery link'
              : 'Secure healthcare navigation & verified doctor directory'}
          </p>

          {/* Language Selector */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#f0f3bd]/40 rounded-xl mt-1 border border-[#02c39a]/30">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                lang === 'en' ? 'bg-[#00a896] text-white shadow-sm' : 'text-[#05668d] hover:text-[#00a896]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('ta')}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                lang === 'ta' ? 'bg-[#00a896] text-white shadow-sm' : 'text-[#05668d] hover:text-[#00a896]'
              }`}
            >
              தமிழ்
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                lang === 'hi' ? 'bg-[#00a896] text-white shadow-sm' : 'text-[#05668d] hover:text-[#00a896]'
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>

        {/* Success or Error Notices */}
        {successMsg && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold text-center">
            ✓ {successMsg}
          </div>
        )}
        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-bold text-center">
            ✕ {error}
          </div>
        )}

        {/* Tab Switcher: Login / Register / Forgot */}
        <div className="flex border-b border-slate-200 mt-6 mb-6">
          <button
            type="button"
            onClick={() => {
              setStep('login');
              setError('');
              setSuccessMsg('');
            }}
            className={`flex-1 pb-3 text-xs font-bold transition-all border-b-2 ${
              step === 'login'
                ? 'border-[#00a896] text-[#05668d]'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            {getLocalizedLabel('Sign In', 'உள்நுழைக', 'साइन इन')}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep('register');
              setError('');
              setSuccessMsg('');
            }}
            className={`flex-1 pb-3 text-xs font-bold transition-all border-b-2 ${
              step === 'register'
                ? 'border-[#00a896] text-[#05668d]'
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            {getLocalizedLabel('Create Account', 'புதிய கணக்கு', 'खाता बनाएं')}
          </button>
        </div>

        {/* Fast-Track Demo Portals */}
        {step === 'login' && (
          <div className="mb-6 p-4 rounded-2xl bg-[#f0f3bd]/40 border border-[#02c39a]/30">
            <div className="text-[11px] font-bold text-[#05668d] uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>⚡ One-Click Role Portals</span>
              <span className="text-[10px] text-[#028090] font-normal">Supabase Sessions</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDemoSignIn('patient')}
                className="p-2.5 rounded-xl border border-[#02c39a]/40 bg-white hover:bg-[#f0f3bd]/30 flex flex-col items-center justify-center gap-1.5 transition-all text-center group cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-[#00a896] group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-bold text-slate-800">Patient</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoSignIn('doctor')}
                className="p-2.5 rounded-xl border border-[#028090]/40 bg-white hover:bg-[#f0f3bd]/30 flex flex-col items-center justify-center gap-1.5 transition-all text-center group cursor-pointer"
              >
                <Stethoscope className="w-4 h-4 text-[#028090] group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-bold text-slate-800">Doctor</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoSignIn('admin')}
                className="p-2.5 rounded-xl border border-[#05668d]/40 bg-white hover:bg-[#f0f3bd]/30 flex flex-col items-center justify-center gap-1.5 transition-all text-center group cursor-pointer"
              >
                <Shield className="w-4 h-4 text-[#05668d] group-hover:scale-110 transition-transform" />
                <span className="text-[11px] font-bold text-slate-800">Admin</span>
              </button>
            </div>
          </div>
        )}

        {/* FORGOT PASSWORD FORM */}
        {step === 'forgot_password' ? (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {getLocalizedLabel('Email Address', 'மின்னஞ்சல் முகவரி', 'ईमेल आईडी')} *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@mednav.in"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#00a896] focus:ring-1 focus:ring-[#00a896]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-[#00a896] hover:bg-[#028090] text-white font-extrabold text-xs transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loading ? 'Sending...' : 'Send Password Reset Email'}</span>
            </button>

            <button
              type="button"
              onClick={() => setStep('login')}
              className="w-full text-center text-xs text-[#05668d] hover:underline font-bold mt-2"
            >
              ← Back to Sign In
            </button>
          </form>
        ) : (
          /* LOGIN OR REGISTER FORM */
          <form onSubmit={step === 'register' ? handleRegister : handleLogin} className="space-y-4">
            {step === 'register' && (
              <>
                <div className="p-3 bg-[#f0f3bd]/40 rounded-xl border border-[#02c39a]/30 mb-2">
                  <label className="block text-[11px] font-bold text-[#05668d] mb-1.5">
                    Select Account Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegisteredRole('patient')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        registeredRole === 'patient'
                          ? 'bg-[#00a896] text-white shadow-sm'
                          : 'bg-white text-slate-700 border border-slate-200'
                      }`}
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>Patient</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegisteredRole('doctor')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        registeredRole === 'doctor'
                          ? 'bg-[#00a896] text-white shadow-sm'
                          : 'bg-white text-slate-700 border border-slate-200'
                      }`}
                    >
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>Doctor</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {getLocalizedLabel('Full Legal Name', 'முழு பெயர்', 'पूरा नाम')} *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. John Doe"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#00a896] focus:ring-1 focus:ring-[#00a896]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {getLocalizedLabel('Phone Number', 'தொலைபேசி எண்', 'फ़ोन नंबर')}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#00a896] focus:ring-1 focus:ring-[#00a896]"
                    />
                  </div>
                </div>

                {registeredRole === 'doctor' && (
                  <div className="space-y-3 p-3 bg-sky-50 rounded-xl border border-sky-100">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Qualification
                        </label>
                        <input
                          type="text"
                          value={qualification}
                          onChange={(e) => setQualification(e.target.value)}
                          placeholder="e.g. MBBS, MD"
                          className="w-full px-3 py-2 rounded-lg border border-sky-200 text-xs text-slate-900 outline-none bg-white focus:border-[#00a896]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Hospital / Clinic
                        </label>
                        <input
                          type="text"
                          value={hospitalName}
                          onChange={(e) => setHospitalName(e.target.value)}
                          placeholder="e.g. City General Hospital"
                          className="w-full px-3 py-2 rounded-lg border border-sky-200 text-xs text-slate-900 outline-none bg-white focus:border-[#00a896]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {getLocalizedLabel('Email Address', 'மின்னஞ்சல் / ஐடி', 'ईमेल आईडी')} *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@mednav.in"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#00a896] focus:ring-1 focus:ring-[#00a896]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  {getLocalizedLabel('Password', 'கடவுச்சொல்', 'पासवर्ड')} *
                </label>
                {step === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStep('forgot_password');
                      setError('');
                      setSuccessMsg('');
                    }}
                    className="text-[11px] font-bold text-[#00a896] hover:underline"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#00a896] focus:ring-1 focus:ring-[#00a896]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-[#00a896] hover:bg-[#028090] text-white font-extrabold text-xs transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <span>
                {loading
                  ? 'Processing...'
                  : step === 'register'
                  ? lang === 'ta'
                    ? 'கணக்கு பதிவு செய் (Sign Up)'
                    : lang === 'hi'
                    ? 'पंजीकरण पूरा करें'
                    : 'Create Supabase Account'
                  : lang === 'ta'
                  ? 'உள்நுழைக (Sign In)'
                  : lang === 'hi'
                  ? 'साइन इन करें'
                  : 'Sign In with Supabase'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
