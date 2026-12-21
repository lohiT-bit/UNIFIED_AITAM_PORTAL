import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  KeyRound,
  Mail,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CAMPUS_MEDIA } from '../data/campusSeedData';
import { auth, googleProvider, INITIAL_ADMIN_EMAIL } from '../services/firebaseConfig';
import { checkIsAdmin, saveUserProfile } from '../services/firestoreService';
import { requestEmailVerificationCode, verifyEmailCode } from '../services/emailService';
import { DEPARTMENT_CODES, type DepartmentCode, type UserRole } from '../types/portal';
import { ResilientImage } from './ResilientImage';

interface AuthScreenProps {
  selectedRole: Exclude<UserRole, 'visitor'>;
  onBack: () => void;
  onAuthenticated: (role: Exclude<UserRole, 'visitor'>, emailVerifiedByCode?: boolean) => void;
  onChangeRole: (role: Exclude<UserRole, 'visitor'>) => void;
}

const ROLE_META: Record<
  Exclude<UserRole, 'visitor'>,
  { label: string; tagline: string; Icon: typeof GraduationCap }
> = {
  student: {
    label: 'Student',
    tagline: 'Access your timetable, attendance, marks, exam deadlines, and Lost & Found.',
    Icon: GraduationCap,
  },
  faculty: {
    label: 'Faculty',
    tagline: 'Manage syllabus tracking, exam schedules, and your department profile.',
    Icon: BookOpen,
  },
  parent: {
    label: 'Parent',
    tagline: "Link to your child's roll number to view classroom, attendance, marks, and dues.",
    Icon: Users,
  },
  admin: {
    label: 'Admin',
    tagline: 'Approve AI-extracted circulars, manage designations, and dispatch notices.',
    Icon: ShieldCheck,
  },
};

function friendlyAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in the Firebase Console for this project. Enable Email/Password under Authentication > Sign-in method, or use Google Sign-In below.';
  }
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/wrong-password') ||
    raw.includes('auth/user-not-found')
  ) {
    return 'Incorrect email or password. Verify your credentials or switch to the Register (Sign Up) tab.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to the Login tab to sign in.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'This preview domain needs to be allowlisted in Firebase Console > Authentication > Authorized domains.';
  }
  return raw;
}

export function AuthScreen({
  selectedRole,
  onBack,
  onAuthenticated,
  onChangeRole,
}: AuthScreenProps) {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [department, setDepartment] = useState<DepartmentCode>('CSE');
  const [rollNumber, setRollNumber] = useState('');
  const [linkedStudentRoll, setLinkedStudentRoll] = useState('');
  const [showDemo, setShowDemo] = useState(false);

  const [step, setStep] = useState<'credentials' | 'verifyCode'>('credentials');
  const [pendingRole, setPendingRole] = useState<Exclude<UserRole, 'visitor'>>(selectedRole);
  const [codeInput, setCodeInput] = useState('');
  const [codeStatus, setCodeStatus] = useState<{
    type: 'info' | 'warning' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [webhookConfigured, setWebhookConfigured] = useState<boolean | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { label, tagline, Icon } = ROLE_META[selectedRole];

  const handleSendCode = async (targetEmail: string, targetName?: string) => {
    setCodeStatus({ type: 'info', text: 'Sending 6-digit verification code...' });
    try {
      const res = await requestEmailVerificationCode(targetEmail, targetName);
      setWebhookConfigured(res.configured);
      if (res.sent) {
        setCodeStatus({ type: 'success', text: res.message });
      } else {
        setCodeStatus({ type: 'warning', text: res.message });
      }
    } catch (err) {
      setCodeStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send verification code.',
      });
    }
  };

  const finalizeProfileAndEnter = async (
    uid: string,
    userEmail: string,
    name: string,
    roleChoice: Exclude<UserRole, 'visitor'>,
    emailVerifiedByCode: boolean,
    firebaseEmailVerified: boolean
  ) => {
    const adminCheck = await checkIsAdmin(uid, userEmail, firebaseEmailVerified);
    const effectiveRole: Exclude<UserRole, 'visitor'> =
      roleChoice === 'admin' && !adminCheck ? 'student' : roleChoice;

    await saveUserProfile({
      uid,
      email: userEmail.toLowerCase(),
      displayName: name || userEmail.split('@')[0],
      role: adminCheck && roleChoice === 'admin' ? 'admin' : effectiveRole,
      department,
      rollNumber: roleChoice === 'student' && rollNumber.trim() ? rollNumber.trim().toUpperCase() : undefined,
      linkedStudentRoll:
        roleChoice === 'parent' && linkedStudentRoll.trim()
          ? linkedStudentRoll.trim().toUpperCase()
          : undefined,
      emailVerifiedByCode,
    });

    onAuthenticated(
      adminCheck && roleChoice === 'admin' ? 'admin' : effectiveRole,
      emailVerifiedByCode
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (activeTab === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const targetEmail = cred.user.email || email.trim();
        if (selectedRole === 'admin') {
          const isAdmin = await checkIsAdmin(cred.user.uid, targetEmail, cred.user.emailVerified);
          if (!isAdmin) {
            setError(
              `This account (${targetEmail}) is not authorized for Admin access. Sign in with the verified Admin email (${INITIAL_ADMIN_EMAIL}) or switch roles.`
            );
            setLoading(false);
            return;
          }
        }
        await finalizeProfileAndEnter(
          cred.user.uid,
          targetEmail,
          cred.user.displayName || targetEmail.split('@')[0],
          selectedRole,
          cred.user.emailVerified,
          cred.user.emailVerified
        );
      } else {
        if (!displayName.trim()) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        if (selectedRole === 'student' && !rollNumber.trim()) {
          setError('Please enter your Student Roll Number.');
          setLoading(false);
          return;
        }
        if (selectedRole === 'parent' && !linkedStudentRoll.trim()) {
          setError("Please enter your child's Student Roll Number.");
          setLoading(false);
          return;
        }

        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        await sendEmailVerification(cred.user).catch(() => {});

        const adminCheck = await checkIsAdmin(
          cred.user.uid,
          email.trim(),
          cred.user.emailVerified
        );
        if (selectedRole === 'admin' && !adminCheck) {
          setError(
            `Account created for ${email.trim()}, but Admin privileges must be granted in Firestore /admins or by using ${INITIAL_ADMIN_EMAIL}. Saved as a Student profile.`
          );
        }

        const safeRole: Exclude<UserRole, 'visitor'> =
          selectedRole === 'admin' && !adminCheck ? 'student' : selectedRole;
        setPendingRole(safeRole);

        await saveUserProfile({
          uid: cred.user.uid,
          email: email.trim().toLowerCase(),
          displayName: displayName.trim(),
          role: safeRole,
          department,
          rollNumber:
            safeRole === 'student' && rollNumber.trim()
              ? rollNumber.trim().toUpperCase()
              : undefined,
          linkedStudentRoll:
            safeRole === 'parent' && linkedStudentRoll.trim()
              ? linkedStudentRoll.trim().toUpperCase()
              : undefined,
          emailVerifiedByCode: false,
        });

        setStep('verifyCode');
        await handleSendCode(email.trim().toLowerCase(), displayName.trim());
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const userEmail = cred.user.email || '';
      const isAdmin = await checkIsAdmin(cred.user.uid, userEmail, cred.user.emailVerified);
      if (selectedRole === 'admin' && !isAdmin) {
        setError(
          `Signed in as ${userEmail}, which is not an authorized Admin account. Only verified Admin accounts can open the Admin console.`
        );
        setLoading(false);
        return;
      }
      await finalizeProfileAndEnter(
        cred.user.uid,
        userEmail,
        cred.user.displayName || userEmail.split('@')[0],
        selectedRole,
        cred.user.emailVerified,
        cred.user.emailVerified
      );
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await verifyEmailCode(email.trim().toLowerCase(), codeInput.trim());
      if (result.verified && auth.currentUser) {
        await finalizeProfileAndEnter(
          auth.currentUser.uid,
          auth.currentUser.email || email.trim(),
          auth.currentUser.displayName || displayName,
          pendingRole,
          true,
          auth.currentUser.emailVerified
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      {/* Top Bar with prominent Switch Role / Back button */}
      <header className="bg-white border-b border-[#E2E6EC]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#0B1F3A] hover:text-[#C27803] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Switch Role / Back
          </button>

          <span className="font-serif text-lg font-bold tracking-tight text-[#0B1F3A]">
            AITAM
          </span>

          <span className="text-xs font-medium text-[#64748B] hidden sm:inline">
            {label} Authentication
          </span>
        </div>
      </header>

      {/* Dedicated Full-Screen Split Auth Canvas */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl bg-white border border-[#E2E6EC] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Institutional Panel */}
          <aside className="lg:col-span-5 bg-[#0B1F3A] text-white flex flex-col justify-between relative overflow-hidden min-h-[220px]">
            <ResilientImage
              src={CAMPUS_MEDIA.hero}
              alt="AITAM Campus"
              className="absolute inset-0 w-full h-full object-cover opacity-25"
              fallbackTitle="AITAM"
            />
            <div className="relative z-10 p-8 flex flex-col justify-between h-full">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#FCD34D] mb-4">
                  Aditya Institute of Technology &amp; Management
                </p>
                <div className="w-11 h-11 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center mb-5">
                  <Icon className="w-5 h-5 text-[#FCD34D]" strokeWidth={1.75} />
                </div>
                <h1 className="font-serif text-3xl font-semibold leading-tight mb-3">
                  {label} Portal
                </h1>
                <p className="text-sm text-slate-200 leading-relaxed">{tagline}</p>
              </div>

              <div className="mt-8 pt-5 border-t border-white/15 space-y-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-slate-300">
                  Switch Account Type
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(['student', 'faculty', 'parent', 'admin'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        onChangeRole(r);
                        setError('');
                        setStep('credentials');
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        selectedRole === r
                          ? 'bg-[#FCD34D] text-[#0B1F3A]'
                          : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      {ROLE_META[r].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>

          {/* Right Form Panel */}
          <section className="lg:col-span-7 p-6 sm:p-10">
            {step === 'credentials' ? (
              <>
                {/* TWO PROMINENT TABS: Login & Register (Sign Up) */}
                <div
                  className="grid grid-cols-2 gap-1 p-1 bg-[#F6F7F9] border border-[#E2E6EC] rounded-lg mb-6"
                  role="tablist"
                  aria-label="Authentication mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'login'}
                    onClick={() => {
                      setActiveTab('login');
                      setError('');
                    }}
                    className={`py-2.5 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                      activeTab === 'login'
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-[#475569] hover:text-[#0B1F3A]'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'register'}
                    onClick={() => {
                      setActiveTab('register');
                      setError('');
                    }}
                    className={`py-2.5 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                      activeTab === 'register'
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-[#475569] hover:text-[#0B1F3A]'
                    }`}
                  >
                    Register (Sign Up)
                  </button>
                </div>

                <h2 className="font-serif text-2xl font-semibold text-[#0B1F3A] mb-1">
                  {activeTab === 'login'
                    ? `${label} Login`
                    : `Create ${label} Account`}
                </h2>
                <p className="text-xs text-[#64748B] mb-5">
                  {activeTab === 'login'
                    ? 'Sign in with your Firebase Email & Password or Google account.'
                    : 'Your role and profile details are saved directly to Cloud Firestore.'}
                </p>

                {error && (
                  <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {activeTab === 'register' && (
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g. Lakshmi Narayana Rao"
                        className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        selectedRole === 'parent'
                          ? 'parent.cse@aitam.edu.in'
                          : selectedRole === 'admin'
                          ? INITIAL_ADMIN_EMAIL
                          : `${selectedRole}.cse@aitam.edu.in`
                      }
                      className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>

                  {activeTab === 'register' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#334155] mb-1">
                          Department
                        </label>
                        <select
                          value={department}
                          onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
                          className="w-full px-3 py-2.5 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                        >
                          {DEPARTMENT_CODES.map((code) => (
                            <option key={code} value={code}>
                              {code}
                            </option>
                          ))}
                        </select>
                      </div>

                      {selectedRole === 'student' && (
                        <div>
                          <label className="block text-xs font-medium text-[#334155] mb-1">
                            Student Roll Number
                          </label>
                          <input
                            type="text"
                            required
                            value={rollNumber}
                            onChange={(e) => setRollNumber(e.target.value)}
                            placeholder="e.g. 22A51A0501"
                            className="w-full px-3 py-2.5 text-sm font-mono border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                          />
                        </div>
                      )}

                      {selectedRole === 'parent' && (
                        <div>
                          <label className="block text-xs font-medium text-[#334155] mb-1">
                            Child&apos;s Roll Number
                          </label>
                          <input
                            type="text"
                            required
                            value={linkedStudentRoll}
                            onChange={(e) => setLinkedStudentRoll(e.target.value)}
                            placeholder="e.g. 22A51A0501"
                            className="w-full px-3 py-2.5 text-sm font-mono border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loading
                      ? 'Please wait...'
                      : activeTab === 'login'
                      ? `Login as ${label}`
                      : `Register as ${label}`}
                  </button>
                </form>

                <div className="my-5 flex items-center gap-3">
                  <div className="flex-1 h-px bg-[#E2E6EC]" />
                  <span className="text-xs text-[#64748B]">or</span>
                  <div className="flex-1 h-px bg-[#E2E6EC]" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 border border-[#CBD5E1] rounded-md text-sm font-medium text-[#0F172A] bg-white hover:bg-[#F6F7F9] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4 text-[#0B1F3A]" />
                  Continue with Google
                </button>

                {/* Demo Credentials Drawer */}
                <div className="mt-6 pt-4 border-t border-[#E2E6EC]">
                  <button
                    type="button"
                    onClick={() => setShowDemo(!showDemo)}
                    className="w-full flex items-center justify-between text-xs font-medium text-[#475569] hover:text-[#0B1F3A] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#C27803]" />
                      Demo Credentials &amp; Setup Guide
                    </span>
                    {showDemo ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  {showDemo && (
                    <div className="mt-3 p-3.5 rounded-md bg-[#F6F7F9] border border-[#E2E6EC] text-xs text-[#334155] space-y-2">
                      <p className="text-[11px] text-[#64748B] leading-relaxed">
                        Enable Email/Password inside Firebase Console &gt; Authentication &gt; Sign-in method to register password accounts. Seeded sample records link to:
                      </p>
                      <div className="space-y-1 font-mono text-[11px] tabular-nums">
                        <div>
                          <span className="font-sans font-semibold text-[#0B1F3A]">Admin:</span>{' '}
                          {INITIAL_ADMIN_EMAIL} (Google Sign-In)
                        </div>
                        <div>
                          <span className="font-sans font-semibold text-[#0B1F3A]">Student:</span>{' '}
                          student.cse@aitam.edu.in · Roll 22A51A0501
                        </div>
                        <div>
                          <span className="font-sans font-semibold text-[#0B1F3A]">Parent:</span>{' '}
                          parent.cse@aitam.edu.in → Linked 22A51A0501
                        </div>
                        <div>
                          <span className="font-sans font-semibold text-[#0B1F3A]">Faculty:</span>{' '}
                          faculty.cse@aitam.edu.in (Dr. Ramesh Babu)
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <form onSubmit={handleVerifyCodeSubmit} className="space-y-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#C27803] mb-1">
                    Email Verification
                  </p>
                  <h2 className="font-serif text-2xl font-semibold text-[#0B1F3A]">
                    Enter 6-Digit Verification Code
                  </h2>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-md bg-[#F6F7F9] border border-[#E2E6EC]">
                  <Mail className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
                  <div className="text-xs text-[#334155] leading-relaxed">
                    Account created for <strong className="text-[#0B1F3A]">{email}</strong>.
                    {codeStatus && (
                      <p
                        className={`mt-1.5 font-medium ${
                          codeStatus.type === 'success'
                            ? 'text-green-700'
                            : codeStatus.type === 'warning'
                            ? 'text-[#B45309]'
                            : codeStatus.type === 'error'
                            ? 'text-red-700'
                            : 'text-[#475569]'
                        }`}
                      >
                        {codeStatus.text}
                      </p>
                    )}
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full px-3 py-2.5 text-center text-lg font-mono tracking-[0.35em] border border-[#CBD5E1] rounded-md focus:border-[#0B1F3A] focus:outline-none tabular-nums"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || codeInput.length !== 6}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Verifying...' : 'Verify & Enter Portal'}
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2">
                  <button
                    type="button"
                    onClick={() => handleSendCode(email, displayName)}
                    className="font-medium text-[#0B1F3A] hover:text-[#C27803] cursor-pointer"
                  >
                    Resend code
                  </button>
                  {webhookConfigured === false && auth.currentUser && (
                    <button
                      type="button"
                      onClick={() =>
                        finalizeProfileAndEnter(
                          auth.currentUser!.uid,
                          auth.currentUser!.email || email,
                          auth.currentUser!.displayName || displayName,
                          pendingRole,
                          false,
                          auth.currentUser!.emailVerified
                        )
                      }
                      className="font-medium text-[#64748B] hover:text-[#0B1F3A] cursor-pointer"
                    >
                      Continue to portal (verify via email link) →
                    </button>
                  )}
                </div>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
