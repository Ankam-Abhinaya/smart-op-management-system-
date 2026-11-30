import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Shield, Stethoscope, UserPlus, Users } from 'lucide-react';
import { apiFetch } from '../api';
import { LANGUAGES, t } from '../i18n';
import type { LanguageCode, User, UserRole } from '../types';
import { BrandEmblem } from './BrandAndAvatar';

interface AuthViewProps {
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  onAuthSuccess: (token: string, user: User) => void;
  onBackToSplash: () => void;
}

interface UnclaimedDoctor {
  doctorId: number;
  name: string;
  departmentName: string;
}

export function AuthView({
  language,
  onSelectLanguage,
  onAuthSuccess,
  onBackToSplash,
}: AuthViewProps) {
  const [role, setRole] = useState<UserRole>('patient');
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'doctor_activate'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Admin bootstrap status
  const [adminStatus, setAdminStatus] = useState<{ hasAdmin: boolean; envPasscodeConfigured: boolean } | null>(
    null
  );
  // Unclaimed doctors
  const [unclaimedDoctors, setUnclaimedDoctors] = useState<UnclaimedDoctor[]>([]);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Patient registration fields
  const [regName, setRegName] = useState('');
  const [regAge, setRegAge] = useState('');
  const [regGender, setRegGender] = useState('Female');
  const [regMobile, setRegMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regBloodGroup, setRegBloodGroup] = useState('O+');
  const [regAddress, setRegAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Admin bootstrap fields
  const [adminName, setAdminName] = useState('Hospital Administrator');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminMobile, setAdminMobile] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Doctor activation fields
  const [selectedDoctorId, setSelectedDoctorId] = useState<number>(0);
  const [doctorNewPassword, setDoctorNewPassword] = useState('');

  // Forgot password fields
  const [fpName, setFpName] = useState('');
  const [fpMobile, setFpMobile] = useState('');
  const [fpEmail, setFpEmail] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');

  const loadMeta = async () => {
    try {
      const [adm, docs] = await Promise.all([
        apiFetch<{ hasAdmin: boolean; envPasscodeConfigured: boolean }>('/api/auth/admin-status'),
        apiFetch<UnclaimedDoctor[]>('/api/auth/doctors-unclaimed'),
      ]);
      setAdminStatus(adm);
      setUnclaimedDoctors(docs);
      if (docs.length > 0 && selectedDoctorId === 0) {
        setSelectedDoctorId(docs[0].doctorId);
      }
    } catch {
      // Ignore transient load error
    }
  };

  useEffect(() => {
    void loadMeta();
  }, []);

  const switchRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setMode('login');
    setError('');
    setSuccessMsg('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ role, identifier, password }),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: regName,
          age: Number(regAge),
          gender: regGender,
          mobile: regMobile,
          email: regEmail,
          bloodGroup: regBloodGroup,
          address: regAddress,
          password: regPassword,
          preferredLanguage: language,
        }),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/admin-bootstrap', {
        method: 'POST',
        body: JSON.stringify({
          name: adminName,
          email: adminEmail,
          mobile: adminMobile,
          password: adminPassword,
          preferredLanguage: language,
        }),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/doctor-activate', {
        method: 'POST',
        body: JSON.stringify({
          doctorId: selectedDoctorId,
          password: doctorNewPassword,
        }),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({
          role,
          name: fpName,
          mobile: fpMobile,
          email: fpEmail,
          newPassword: fpNewPassword,
        }),
      });
      setSuccessMsg('Password reset successfully. You can now sign in with your new password.');
      setMode('login');
      setFpNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const showAdminSetup =
    role === 'admin' && mode === 'login' && adminStatus && !adminStatus.hasAdmin && !adminStatus.envPasscodeConfigured;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToSplash}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t(language, 'appName')}</span>
          </button>

          <div className="flex items-center gap-2">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => onSelectLanguage(lang.code)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                  language === lang.code
                    ? 'bg-teal-700 text-white font-medium'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {lang.nativeLabel}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <BrandEmblem size={40} />
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">{t(language, 'appName')} Portal</h1>
              <p className="text-sm text-slate-500">{t(language, 'appSubtitle')}</p>
            </div>
          </div>

          {/* Role Selector Tabs */}
          <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => switchRole('patient')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                role === 'patient' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{t(language, 'patient')}</span>
            </button>
            <button
              type="button"
              onClick={() => switchRole('doctor')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                role === 'doctor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Stethoscope className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{t(language, 'doctor')}</span>
            </button>
            <button
              type="button"
              onClick={() => switchRole('admin')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                role === 'admin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{t(language, 'admin')}</span>
            </button>
          </div>

          {error ? (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
          ) : null}
          {successMsg ? (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              {successMsg}
            </div>
          ) : null}

          {/* Admin Initial Setup Form (when no admin exists and ADMIN_PASSCODE unset) */}
          {showAdminSetup ? (
            <form onSubmit={handleAdminBootstrap} className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">Initial Hospital Admin Setup</p>
                <p className="mt-1">
                  Create the primary administrator account to manage doctors, departments, patients, and hospital analytics.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Admin Name</label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Admin Email</label>
                  <input
                    type="email"
                    required
                    placeholder="admin@hospital.org"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={adminMobile}
                    onChange={(e) => setAdminMobile(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Set Admin Password (6+ chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Setting up...' : 'Claim Admin Account & Sign In'}
              </button>
            </form>
          ) : null}

          {/* Standard Login Form */}
          {!showAdminSetup && mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  {t(language, 'mobileOrEmail')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={role === 'doctor' ? 'priya.sharma@pranaop.org or mobile' : 'Enter mobile number or email'}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t(language, 'password')}</label>
                <input
                  type="password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Signing in...' : `${t(language, 'signIn')} as ${t(language, role)}`}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('forgot');
                  }}
                  className="inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-700 font-medium cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{t(language, 'forgotPassword')}?</span>
                </button>

                {role === 'patient' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setMode('register');
                    }}
                    className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-800 font-semibold cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>New Patient? {t(language, 'register')}</span>
                  </button>
                ) : null}

                {role === 'doctor' && unclaimedDoctors.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setMode('doctor_activate');
                    }}
                    className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-800 font-semibold cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>First-Time Doctor Activation</span>
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}

          {/* Patient Registration Form */}
          {role === 'patient' && mode === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {t(language, 'fullName')} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ananya Rao"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t(language, 'age')} *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={120}
                      placeholder="28"
                      value={regAge}
                      onChange={(e) => setRegAge(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t(language, 'gender')}</label>
                    <select
                      value={regGender}
                      onChange={(e) => setRegGender(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {t(language, 'mobileNumber')} *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={regMobile}
                    onChange={(e) => setRegMobile(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {t(language, 'emailOptional')}
                  </label>
                  <input
                    type="email"
                    placeholder="patient@example.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t(language, 'bloodGroup')}</label>
                  <select
                    value={regBloodGroup}
                    onChange={(e) => setRegBloodGroup(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {t(language, 'password')} (6+ chars) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t(language, 'address')}</label>
                <input
                  type="text"
                  placeholder="City / Locality"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Creating Account...' : t(language, 'createAccount')}
              </button>

              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Already registered? {t(language, 'signIn')}
              </button>
            </form>
          ) : null}

          {/* First-Time Doctor Activation */}
          {role === 'doctor' && mode === 'doctor_activate' ? (
            <form onSubmit={handleDoctorActivate} className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">Activate Hospital Doctor Account</p>
                <p className="mt-1">
                  Select your hospital doctor profile below and choose a password to unlock your Doctor Dashboard.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Select Doctor Profile</label>
                <select
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {unclaimedDoctors.map((doc) => (
                    <option key={doc.doctorId} value={doc.doctorId}>
                      {doc.name} — {doc.departmentName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Set Portal Password (6+ chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={doctorNewPassword}
                  onChange={(e) => setDoctorNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Activating...' : 'Activate & Enter Doctor Dashboard'}
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Back to Doctor Sign In
              </button>
            </form>
          ) : null}

          {/* Forgot Password Form */}
          {mode === 'forgot' ? (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
                Verify your registered full name, mobile number, and email to set a new password.
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Registered Full Name *</label>
                <input
                  type="text"
                  required
                  value={fpName}
                  onChange={(e) => setFpName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registered Mobile *</label>
                  <input
                    type="tel"
                    required
                    value={fpMobile}
                    onChange={(e) => setFpMobile(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registered Email</label>
                  <input
                    type="email"
                    value={fpEmail}
                    onChange={(e) => setFpEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">New Password (6+ chars) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={fpNewPassword}
                  onChange={(e) => setFpNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          ) : null}
        </div>
      </main>
    </div>
  );
}
