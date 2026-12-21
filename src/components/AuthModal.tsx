import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ChevronDown, ChevronUp, KeyRound, Mail, ShieldCheck, X } from 'lucide-react';
import { auth, googleProvider, INITIAL_ADMIN_EMAIL } from '../services/firebaseConfig';
import { checkIsAdmin, saveUserProfile } from '../services/firestoreService';
import { requestEmailVerificationCode, verifyEmailCode } from '../services/emailService';
import { DEPARTMENT_CODES, type DepartmentCode, type UserRole } from '../types/portal';

interface AuthModalProps {
  selectedRole: Exclude<UserRole, 'visitor'>;
  onClose: () => void;
  onAuthenticated: (role: Exclude<UserRole, 'visitor'>, emailVerifiedByCode?: boolean) => void;
  onChangeRole: (role: Exclude<UserRole, 'visitor'>) => void;
}

const ROLE_LABELS: Record<Exclude<UserRole, 'visitor'>, string> = {
  student: 'Student',
  faculty: 'Faculty',
  parent: 'Parent',
  admin: 'Admin',
};

function friendlyAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in the Firebase Console for this project. Enable Email/Password under Authentication > Sign-in method, or use Google Sign-In below.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Please verify your credentials or create an account.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In to continue.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before finishing.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'This preview domain needs to be allowlisted in Firebase Console > Authentication > Authorized domains.';
  }
  return raw;
}

export function AuthModal({
  selectedRole,
  onClose,
  onAuthenticated,
  onChangeRole,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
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
  const [codeStatus, setCodeStatus] = useState<{ type: 'info' | 'warning' | 'success' | 'error'; text: string } | null>(null);
  const [webhookConfigured, setWebhookConfigured] = useState<boolean | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSendCode = async (targetEmail: string, targetName?: string) => {
    setCodeStatus({ type: 'info', text: 'Requesting 6-digit verification code...' });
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
        text: err instanceof Error ? err.message : 'Unable to request verification code.',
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
      email: userEmail,
      displayName: name || userEmail.split('@')[0],
      role: adminCheck && roleChoice === 'admin' ? 'admin' : effectiveRole,
      department,
      rollNumber: roleChoice === 'student' ? rollNumber.trim().toUpperCase() : undefined,
      linkedStudentRoll:
        roleChoice === 'parent' ? linkedStudentRoll.trim().toUpperCase() : undefined,
      emailVerifiedByCode,
    });

    onAuthenticated(adminCheck && roleChoice === 'admin' ? 'admin' : effectiveRole, emailVerifiedByCode);
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'signin') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const targetEmail = cred.user.email || email.trim();
        if (selectedRole === 'admin') {
          const isAdmin = await checkIsAdmin(cred.user.uid, targetEmail, cred.user.emailVerified);
          if (!isAdmin) {
            setError(
              `This account (${targetEmail}) is not registered as an Admin. Sign in with the verified Admin email (${INITIAL_ADMIN_EMAIL}) or choose another role.`
            );
            setLoading(false);
            return;
          }
        }
        await finalizeProfileAndEnter(
          cred.user.uid,
          targetEmail,
          cred.user.displayName || displayName || targetEmail.split('@')[0],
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
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        await sendEmailVerification(cred.user).catch(() => {});

        const safeRole = selectedRole === 'admin' ? 'student' : selectedRole;
        setPendingRole(safeRole);
        await saveUserProfile({
          uid: cred.user.uid,
          email: email.trim().toLowerCase(),
          displayName: displayName.trim(),
          role: safeRole,
          department,
          rollNumber: safeRole === 'student' ? rollNumber.trim().toUpperCase() : undefined,
          linkedStudentRoll:
            safeRole === 'parent' ? linkedStudentRoll.trim().toUpperCase() : undefined,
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
          `Signed in as ${userEmail}, which is not an authorized Admin account. Only verified Admin accounts can enter the Admin console.`
        );
        setLoading(false);
        return;
      }

      // Trigger 6-digit verification code step option when user specifically wants code verification
      setPendingRole(selectedRole);
      setEmail(userEmail);
      setDisplayName(cred.user.displayName || userEmail.split('@')[0]);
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071528]/60 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${ROLE_LABELS[selectedRole]} sign in`}
    >
      <div className="w-full max-w-md bg-white border border-[#E2E6EC] rounded-lg overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-5 bg-[#0B1F3A] text-white flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#FCD34D] mb-1">
              AITAM Campus Portal
            </p>
            <h2 className="font-serif text-2xl font-semibold">
              {step === 'verifyCode'
                ? 'Verify your email'
                : `${ROLE_LABELS[selectedRole]} ${mode === 'signin' ? 'Sign In' : 'Registration'}`}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="text-slate-300 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {step === 'credentials' ? (
            <>
              {/* Role switcher tabs */}
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#F6F7F9] rounded-md border border-[#E2E6EC] mb-5">
                {(['student', 'faculty', 'parent', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      onChangeRole(r);
                      setError('');
                    }}
                    className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      selectedRole === r
                        ? 'bg-white text-[#0B1F3A] shadow-xs'
                        : 'text-[#64748B] hover:text-[#0B1F3A]'
                    }`}
                  >
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>

              {/* Google Sign-In button */}
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 border border-[#CBD5E1] rounded-md text-sm font-medium text-[#0F172A] bg-white hover:bg-[#F6F7F9] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4 text-[#0B1F3A]" />
                Continue with Google
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="flex-1 h-px bg-[#E2E6EC]" />
                <span className="text-xs text-[#64748B]">or use email &amp; password</span>
                <div className="flex-1 h-px bg-[#E2E6EC]" />
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                  {error}
                </div>
              )}

              <form onSubmit={handleCredentialsSubmit} className="space-y-3.5">
                {mode === 'signup' && (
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
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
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
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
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
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                  />
                </div>

                {mode === 'signup' && (selectedRole === 'student' || selectedRole === 'faculty') && (
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Department
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as DepartmentCode)}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                    >
                      {DEPARTMENT_CODES.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {mode === 'signup' && selectedRole === 'student' && (
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Roll Number
                    </label>
                    <input
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="e.g. 22A51A0501"
                      className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                )}

                {mode === 'signup' && selectedRole === 'parent' && (
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Child&apos;s Student Roll Number
                    </label>
                    <input
                      type="text"
                      required
                      value={linkedStudentRoll}
                      onChange={(e) => setLinkedStudentRoll(e.target.value)}
                      placeholder="e.g. 22A51A0501"
                      className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-md bg-white focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0B1F3A] rounded-md hover:bg-[#132E54] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {loading
                    ? 'Please wait...'
                    : mode === 'signin'
                    ? `Sign in as ${ROLE_LABELS[selectedRole]}`
                    : 'Create account & send verification code'}
                </button>
              </form>

              {selectedRole !== 'admin' && (
                <p className="mt-4 text-center text-xs text-[#64748B]">
                  {mode === 'signin' ? "Don't have an account? " : 'Already registered? '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === 'signin' ? 'signup' : 'signin');
                      setError('');
                    }}
                    className="font-semibold text-[#0B1F3A] hover:text-[#C27803] cursor-pointer"
                  >
                    {mode === 'signin' ? 'Register with code verification' : 'Sign in'}
                  </button>
                </p>
              )}

              {/* Demo Credentials Helper Drawer */}
              <div className="mt-5 pt-4 border-t border-[#E2E6EC]">
                <button
                  type="button"
                  onClick={() => setShowDemo(!showDemo)}
                  className="w-full flex items-center justify-between text-xs font-medium text-[#475569] hover:text-[#0B1F3A] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#C27803]" />
                    Demo Credentials &amp; Setup Guide
                  </span>
                  {showDemo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showDemo && (
                  <div className="mt-3 p-3.5 rounded-md bg-[#F6F7F9] border border-[#E2E6EC] text-xs text-[#334155] space-y-2">
                    <p className="text-[11px] text-[#64748B] leading-relaxed">
                      Sample Firestore records match the emails below once seeded from the Admin Console. Enable Email/Password in Firebase Authentication if registering password accounts.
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
              <div className="flex items-start gap-3 p-3 rounded-md bg-[#F6F7F9] border border-[#E2E6EC]">
                <Mail className="w-4 h-4 text-[#0B1F3A] mt-0.5 shrink-0" />
                <div className="text-xs text-[#334155] leading-relaxed">
                  We generated a 6-digit verification code for{' '}
                  <strong className="text-[#0B1F3A]">{email}</strong>.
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
                {loading ? 'Verifying...' : 'Verify & enter portal'}
              </button>

              <div className="flex items-center justify-between text-xs pt-2">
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
                    Continue with Firebase email link →
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
