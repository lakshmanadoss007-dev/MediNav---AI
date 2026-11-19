import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  UserCheck,
  Stethoscope,
  MapPin,
  Upload,
  ArrowRight,
  HeartPulse,
  Lock,
  Mail,
  User,
  Phone,
} from 'lucide-react';
import { AuthUser, Language } from '../types';
import { apiFetch, setStoredToken } from '../lib/api';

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
  // Flow steps: 'login' | 'register' | 'select_role'
  const [step, setStep] = useState<'login' | 'register' | 'select_role'>('login');
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [location, setLocation] = useState('');
  const [registeredRole, setRegisteredRole] = useState<'patient' | 'doctor'>('patient');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  // Step 1: Registration Form Submission -> Success -> Redirect to Login Page
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      await apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          fullName,
          phone,
          role: registeredRole,
          preferredLanguage: lang,
          age,
          village: location || 'Melur Rural Village',
          location: location || 'Melur Block, Madurai',
        }),
      });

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

  // Step 2: Login Form Submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      setStoredToken(res.token);

      if (!res.user.role) {
        setPendingUser(res.user);
        setStep('select_role');
      } else {
        onAuthenticated(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  // Quick Demo Fast Track
  const handleDemoSignIn = async (role: 'patient' | 'doctor') => {
    setError('');
    setLoading(true);
    try {
      const demoEmail = role === 'doctor' ? 'doctor@mednav.in' : 'patient@mednav.in';
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail, password: 'password123' }),
      });
      setStoredToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          googleToken: 'mock_google_token_' + Date.now(),
          role: registeredRole,
          preferredLanguage: lang,
        }),
      });
      setStoredToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message || 'Google sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const finalizeRoleSelection = (selectedRole: 'patient' | 'doctor') => {
    if (pendingUser) {
      const finalUser: AuthUser = {
        ...pendingUser,
        role: selectedRole,
      };
      onAuthenticated(finalUser);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl p-6 sm:p-10 shadow-2xl border border-sky-100 relative my-8">
        {/* Header / Brand in Sky Blue & Clean White */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-[#0284C7] text-xs font-bold">
            <HeartPulse className="w-4 h-4 text-[#0284C7]" />
            <span>MedNav AI • Smart Healthcare</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {step === 'select_role'
              ? lang === 'ta'
                ? 'உங்கள் அணுகல் பாத்திரத்தைத் தேர்வுசெய்க'
                : lang === 'hi'
                ? 'अपनी भूमिका का चयन करें'
                : 'Select Your Portal Access'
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

          <p className="text-xs text-slate-500">
            {step === 'select_role'
              ? 'Choose whether to enter as a Patient or a Medical Doctor'
              : 'Secure healthcare navigation & rural doctor directory'}
          </p>

          {/* Language Selector In Auth Page */}
          <div className="inline-flex items-center gap-1 p-1 bg-sky-50 rounded-xl mt-1 border border-sky-100">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                lang === 'en' ? 'bg-[#0284C7] text-white shadow-sm' : 'text-slate-600 hover:text-[#0284C7]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('ta')}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                lang === 'ta' ? 'bg-[#0284C7] text-white shadow-sm' : 'text-slate-600 hover:text-[#0284C7]'
              }`}
            >
              தமிழ்
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('hi')}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                lang === 'hi' ? 'bg-[#0284C7] text-white shadow-sm' : 'text-slate-600 hover:text-[#0284C7]'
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
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 text-xs font-bold text-center">
            {error}
          </div>
        )}

        {/* STEP 3: ROLE SELECTION (Patient or Doctor) AFTER LOGIN */}
        {step === 'select_role' ? (
          <div className="mt-6 space-y-4">
            <div className="text-center text-xs font-bold text-slate-700">
              {lang === 'ta'
                ? 'டாஷ்போர்டிற்குச் செல்ல பாத்திரத்தைத் தேர்ந்தெடுக்கவும்:'
                : lang === 'hi'
                ? 'डैशबोर्ड में जाने के लिए भूमिका चुनें:'
                : 'Select role to enter your dedicated dashboard:'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => finalizeRoleSelection('patient')}
                className="p-6 rounded-2xl border-2 border-sky-100 hover:border-[#0284C7] hover:bg-sky-50/50 flex flex-col items-center text-center gap-3 cursor-pointer transition-all group shadow-sm"
              >
                <div className="w-14 h-14 rounded-2xl bg-sky-100 text-[#0284C7] group-hover:bg-[#0284C7] group-hover:text-white flex items-center justify-center transition-all">
                  <UserCheck className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-800">
                    {lang === 'ta' ? 'நோயாளி போர்டல்' : lang === 'hi' ? 'रोगी पोर्टल' : 'Patient Portal'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Symptom reporting, doctor finder, medical records & AI assistant
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => finalizeRoleSelection('doctor')}
                className="p-6 rounded-2xl border-2 border-sky-100 hover:border-[#0284C7] hover:bg-sky-50/50 flex flex-col items-center text-center gap-3 cursor-pointer transition-all group shadow-sm"
              >
                <div className="w-14 h-14 rounded-2xl bg-sky-100 text-[#0284C7] group-hover:bg-[#0284C7] group-hover:text-white flex items-center justify-center transition-all">
                  <Stethoscope className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-800">
                    {lang === 'ta' ? 'மருத்துவர் போர்டல்' : lang === 'hi' ? 'डॉक्टर पोर्टल' : 'Doctor Portal'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Manage patient appointments, clinical notes, analytics & free camps
                  </p>
                </div>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {/* 1-Click Role Demo Sign-In */}
            <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-100 space-y-2">
              <span className="text-[11px] font-bold text-sky-900 block uppercase">
                {lang === 'ta' ? 'விரைவு டெமோ உள்நுழைவு (1-Click Demo):' : '1-Click Role Demo Sign-In:'}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDemoSignIn('patient')}
                  className="py-2.5 px-3 rounded-xl bg-white border border-sky-200 hover:border-[#0284C7] hover:bg-sky-50 text-[#0284C7] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Demo Patient</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoSignIn('doctor')}
                  className="py-2.5 px-3 rounded-xl bg-white border border-sky-200 hover:border-[#0284C7] hover:bg-sky-50 text-[#0284C7] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>Demo Doctor</span>
                </button>
              </div>
            </div>

            {/* Google OAuth Option */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border border-sky-200 hover:bg-sky-50/50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px bg-slate-200 flex-1" />
              <span className="text-[11px] uppercase font-bold text-slate-400">or</span>
              <div className="h-px bg-slate-200 flex-1" />
            </div>

            {/* Switch Between Sign In & Register */}
            <div className="flex border-b border-sky-100 pb-1">
              <button
                type="button"
                onClick={() => {
                  setStep('login');
                  setError('');
                }}
                className={`flex-1 pb-2 text-xs font-extrabold cursor-pointer transition-all border-b-2 text-center ${
                  step === 'login' ? 'border-[#0284C7] text-[#0284C7]' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                {lang === 'ta' ? 'உள்நுழைக' : lang === 'hi' ? 'साइन इन' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('register');
                  setError('');
                }}
                className={`flex-1 pb-2 text-xs font-extrabold cursor-pointer transition-all border-b-2 text-center ${
                  step === 'register' ? 'border-[#0284C7] text-[#0284C7]' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`}
              >
                {lang === 'ta' ? 'புதிய பதிவு (Sign Up)' : lang === 'hi' ? 'नया पंजीकरण' : 'Sign Up'}
              </button>
            </div>

            {/* FORM: LOGIN OR REGISTER */}
            <form onSubmit={step === 'login' ? handleLogin : handleRegister} className="space-y-4">
              {step === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {lang === 'ta' ? 'முழு பெயர்' : lang === 'hi' ? 'पूरा नाम' : 'Full Name'} *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'ta' ? 'பாத்திரம்' : lang === 'hi' ? 'भूमिका' : 'Role'}
                      </label>
                      <select
                        value={registeredRole}
                        onChange={(e) => setRegisteredRole(e.target.value as any)}
                        className="w-full px-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7]"
                      >
                        <option value="patient">Patient (நோயாளி / रोगी)</option>
                        <option value="doctor">Doctor (மருத்துவர் / डॉक्टर)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'ta' ? 'தொலைபேசி' : lang === 'hi' ? 'फोन' : 'Phone'}
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91-98000-00000"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {lang === 'ta' ? 'கிராமம் / நகரம்' : lang === 'hi' ? 'स्थान' : 'Village / Town / Location'}
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Melur North, Madurai"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7]"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'ta' ? 'மின்னஞ்சல் / ஐடி' : lang === 'hi' ? 'ईमेल आईडी' : 'Email Address'} *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@mednav.in"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {lang === 'ta' ? 'கடவுச்சொல்' : lang === 'hi' ? 'पासवर्ड' : 'Password'} *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-extrabold text-xs transition-all shadow-md shadow-sky-500/25 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <span>
                  {loading
                    ? 'Processing...'
                    : step === 'register'
                    ? lang === 'ta'
                      ? 'கணக்கு பதிவு செய் (Sign Up)'
                      : lang === 'hi'
                      ? 'पंजीकरण पूरा करें'
                      : 'Create Account'
                    : lang === 'ta'
                    ? 'உள்நுழைக (Sign In)'
                    : lang === 'hi'
                    ? 'साइन इन करें'
                    : 'Sign In to Portal'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
