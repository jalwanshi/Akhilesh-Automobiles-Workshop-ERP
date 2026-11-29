import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ArrowRight,
  Wrench,
  ShieldCheck,
  Handshake,
  Shield,
  Loader2,
} from 'lucide-react';
import { BUSINESS_INFO } from '@/constants/business';
import { useAuth } from './AuthContext';
import { cn } from '@/utils/cn';
import logoImg from '@/assets/logo.png';
import desktopBgImg from '@/assets/login screen.png';
import tabletBgImg from '@/assets/tablet login screen.png';
import mobileBgImg from '@/assets/mobile login screen.png';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberSession: z.boolean(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { user, isLoading, firebaseReady, authError, login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isDark = true;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberSession: true,
    },
  });

  if (!isLoading && user) {
    return <Navigate to="/" replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    try {
      await login(values.email, values.password, values.rememberSession);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const displayError = submitError ?? authError;

  return (
    <div
      className={cn(
        'min-h-[100dvh] md:h-[100dvh] w-full relative overflow-x-hidden md:overflow-hidden flex flex-col justify-between transition-colors duration-200',
        isDark ? 'bg-[#0b0c0e] text-white' : 'bg-[#f6f5f0] text-[#111214]',
      )}
    >
      {/* Responsive Full-Bleed Backgrounds (Mobile / iPad / Desktop) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Desktop Background (>= 1024px) */}
        <img
          src={desktopBgImg}
          alt="Akhilesh Automobiles Workshop"
          className="hidden lg:block w-full h-full object-cover object-left animate-bg-settle"
        />
        {/* Tablet / iPad Background (768px - 1023px) */}
        <img
          src={tabletBgImg}
          alt="Akhilesh Automobiles Workshop"
          className="hidden md:block lg:hidden w-full h-full object-cover object-center animate-bg-settle"
        />
        {/* Mobile Background (< 768px) */}
        <img
          src={mobileBgImg}
          alt="Akhilesh Automobiles Workshop"
          className="block md:hidden w-full h-full object-cover object-[center_42%]"
        />

        {/* Theme & Device-Aware Cinematic Overlay */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? 'linear-gradient(90deg, rgba(11,12,14,0.82) 0%, rgba(11,12,14,0.34) 44%, rgba(11,12,14,0.88) 100%)'
              : 'linear-gradient(90deg, rgba(11,12,14,0.78) 0%, rgba(11,12,14,0.32) 45%, rgba(246,245,240,0.92) 72%, rgba(246,245,240,0.98) 100%)',
          }}
        />
        {/* Extra vertical & mobile contrast scrim */}
        <div
          className="absolute inset-0 md:block lg:hidden hidden"
          style={{
            background: isDark
              ? 'rgba(11, 12, 14, 0.52)'
              : 'rgba(246, 245, 240, 0.68)',
          }}
        />
        {/* Mobile Hero Scrim: keep motorcycle bright & visible in upper half */}
        <div
          className="absolute inset-0 md:hidden"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,12,14,0.65) 0%, rgba(11,12,14,0.12) 32%, rgba(11,12,14,0.75) 58%, rgba(11,12,14,0.96) 100%)',
          }}
        />
        <div
          className="hidden lg:block absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,12,14,0.68) 0%, rgba(11,12,14,0) 24%, rgba(11,12,14,0) 76%, rgba(11,12,14,0.88) 100%)',
          }}
        />
        {/* Subtle yellow ambient glow behind right login card */}
        <div
          className="hidden lg:block absolute right-[7%] top-1/2 -translate-y-1/2 w-[480px] h-[480px] rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #F5C400 0%, transparent 70%)' }}
        />
      </div>

      {/* Top Header Bar */}
      <header className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-3 sm:pt-4 flex items-center justify-between gap-4 shrink-0">
        {/* Desktop & Tablet Brand Header */}
        <div className="hidden md:flex items-center gap-4 animate-page-enter">
          <div className={cn(!isDark && 'lg:bg-transparent bg-[#101113] px-2.5 py-1 rounded-lg')}>
            <img
              src={logoImg}
              alt={BUSINESS_INFO.name}
              className="h-9 lg:h-11 w-auto object-contain"
            />
          </div>
          <div className={cn('h-7 w-px', isDark ? 'bg-white/20' : 'bg-neutral-400 lg:bg-white/20')} />
          <div
            className={cn(
              'leading-tight text-[11px] font-bold tracking-wider uppercase',
              isDark ? 'text-white' : 'text-neutral-900 lg:text-white',
            )}
          >
            <p>Ride Smoother</p>
            <p className="text-brand-yellow">Live Better</p>
          </div>
        </div>

        {/* Mobile Compact Spacer (Logo sits centered in hero below) */}
        <div className="flex md:hidden items-center">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-semibold uppercase tracking-widest text-brand-yellow">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-yellow" />
            Workshop ERP
          </span>
        </div>
      </header>

      {/* Main Split-Screen Composition (62% Left / 38% Right on Desktop, Native App Bottom Sheet on Mobile) */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-0 md:px-8 lg:px-12 pt-2 md:py-3 flex flex-col lg:flex-row items-stretch md:items-center justify-end md:justify-center gap-4 lg:gap-8">
        {/* Mobile Centered Brand Logo & Hero Framing (Motorcycle visible below logo, above bottom sheet) */}
        <div className="flex md:hidden flex-col items-center justify-between flex-1 px-5 pt-2 pb-4 text-center">
          <div className="bg-black/45 backdrop-blur-sm px-4 py-2 rounded-2xl border border-white/10 shadow-lg">
            <img
              src={logoImg}
              alt={BUSINESS_INFO.name}
              className="h-14 w-auto max-w-[230px] object-contain mx-auto"
            />
          </div>
          <p className="text-xs font-semibold tracking-wide text-neutral-100 drop-shadow mt-auto pt-20">
            Precision. Performance. Professional Service.
          </p>
        </div>
        {/* Left Panel (~62% width on desktop) */}
        <div className="hidden lg:flex lg:w-[62%] flex-col justify-between self-stretch py-2 pr-6 text-white animate-page-enter">
          <div className="space-y-1.5 max-w-lg">
            <div className="inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-neutral-200">
              <span>Welcome To</span>
              <span className="w-16 h-[1.5px] bg-brand-yellow" />
            </div>
            <h1 className="text-3xl xl:text-[42px] font-extrabold italic tracking-tight leading-[1.06]">
              <span className="block text-white">Akhilesh</span>
              <span className="block text-brand-yellow">Automobiles</span>
            </h1>
            <p className="text-sm text-neutral-200 font-medium">
              Your Trusted Bike Service &amp; Repair Partner
            </p>
          </div>

          {/* Lower-Middle Service Cards (Clear of motorcycle on left & login card on right) */}
          <div className="self-end grid grid-cols-3 gap-3 max-w-md mt-auto pt-4">
            {[
              { icon: Wrench, line1: 'Expert', line2: 'Service' },
              { icon: ShieldCheck, line1: 'Genuine', line2: 'Parts' },
              { icon: Handshake, line1: 'Trusted', line2: 'Care' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.line1}
                  className="rounded-xl bg-[#101215]/80 backdrop-blur-md border border-white/15 px-3.5 py-3 flex flex-col items-center text-center gap-1.5 shadow-lg hover:-translate-y-0.5 hover:border-brand-yellow/50 transition-all duration-200"
                >
                  <Icon className="w-5 h-5 text-brand-yellow" />
                  <div className="text-xs font-semibold leading-tight text-neutral-100">
                    <p>{item.line1}</p>
                    <p>{item.line2}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Panel (~38% width on desktop, centered on iPad, native bottom sheet on Mobile) */}
        <div className="w-full lg:w-[38%] flex flex-col items-center justify-end md:justify-center md:my-auto">
          <div
            className={cn(
              'w-full md:max-w-[480px] lg:max-w-[500px] rounded-t-[28px] md:rounded-[22px] px-5 pt-3.5 pb-6 sm:p-7 xl:p-8 space-y-4 animate-card-enter transition-colors duration-200 border-t-2 md:border',
              isDark
                ? 'bg-gradient-to-b from-[#14171d]/96 to-[#0c0e12]/98 backdrop-blur-xl border-[#F5C400]/65 md:border-[#F5C400]/55 text-white'
                : 'bg-white/97 backdrop-blur-xl border-[#F5C400] md:border-[#F5C400]/80 text-[#111214]',
            )}
            style={{
              boxShadow: isDark
                ? '0 -14px 45px rgba(0, 0, 0, 0.72), 0 0 38px rgba(245, 196, 0, 0.16)'
                : '0 -12px 40px rgba(16, 17, 19, 0.18), 0 0 28px rgba(245, 196, 0, 0.14)',
            }}
          >
            {/* Mobile Native Sheet Handle */}
            <div className="flex md:hidden justify-center pb-0.5">
              <div
                className={cn(
                  'w-10 h-1 rounded-full',
                  isDark ? 'bg-white/20' : 'bg-neutral-300',
                )}
              />
            </div>

            {/* Centered Full Logo (Hidden on mobile since header already shows full logo) */}
            <div className="hidden md:flex justify-center">
              <div
                className={cn(
                  'inline-flex items-center justify-center rounded-xl transition-colors',
                  isDark ? '' : 'bg-[#101113] px-4 py-1.5 border border-neutral-800',
                )}
              >
                <img
                  src={logoImg}
                  alt={BUSINESS_INFO.name}
                  className="h-11 sm:h-12 w-auto object-contain"
                />
              </div>
            </div>

            <div className="space-y-1">
              <h2
                className={cn(
                  'text-lg sm:text-xl font-bold tracking-tight',
                  isDark ? 'text-white' : 'text-[#111214]',
                )}
              >
                Sign in to your workshop
              </h2>
              <p className={cn('text-xs', isDark ? 'text-neutral-400' : 'text-neutral-600')}>
                Enter your credentials to access your account.
              </p>
              <div className="pt-1">
                <div className="w-12 h-[2px] bg-brand-yellow rounded-full" />
              </div>
            </div>

            {!firebaseReady && (
              <div className="p-3 rounded-xl bg-amber-500/15 text-amber-400 text-xs flex items-start gap-2.5 border border-amber-400/30">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Firebase environment variables are not configured yet. Add{' '}
                  <code className="font-mono">VITE_FIREBASE_*</code> keys in{' '}
                  <code className="font-mono">.env.local</code>.
                </span>
              </div>
            )}

            {displayError && (
              <div
                role="alert"
                className={cn(
                  'p-3 rounded-xl text-xs font-medium border',
                  isDark
                    ? 'bg-red-500/15 text-red-300 border-red-500/30'
                    : 'bg-red-50 text-red-700 border-red-200',
                )}
              >
                {displayError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {/* Email Input */}
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className={cn(
                    'block text-[11px] font-semibold uppercase tracking-wider',
                    isDark ? 'text-neutral-300' : 'text-neutral-700',
                  )}
                >
                  Email Address <span className="text-status-danger">*</span>
                </label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    className={cn(
                      'w-full h-12 pl-10 pr-4 rounded-xl border text-sm transition-all duration-150 focus:outline-none focus:border-brand-yellow focus:ring-2 focus:ring-brand-yellow/35',
                      isDark
                        ? 'border-white/15 bg-[#191c22]/95 text-white placeholder:text-neutral-400'
                        : 'border-neutral-300 bg-neutral-50 text-[#111214] placeholder:text-neutral-400',
                    )}
                    {...register('email')}
                  />
                </div>
                {errors.email?.message && (
                  <p className="text-xs text-status-danger font-medium">{errors.email.message}</p>
                )}
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className={cn(
                    'block text-[11px] font-semibold uppercase tracking-wider',
                    isDark ? 'text-neutral-300' : 'text-neutral-700',
                  )}
                >
                  Password <span className="text-status-danger">*</span>
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className={cn(
                      'w-full h-12 pl-10 pr-11 rounded-xl border text-sm transition-all duration-150 focus:outline-none focus:border-brand-yellow focus:ring-2 focus:ring-brand-yellow/35',
                      isDark
                        ? 'border-white/15 bg-[#191c22]/95 text-white placeholder:text-neutral-400'
                        : 'border-neutral-300 bg-neutral-50 text-[#111214] placeholder:text-neutral-400',
                    )}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className={cn(
                      'absolute right-3 p-1.5 rounded-lg transition-colors',
                      isDark
                        ? 'text-neutral-400 hover:text-white'
                        : 'text-neutral-500 hover:text-neutral-900',
                    )}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password?.message && (
                  <p className="text-xs text-status-danger font-medium">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Remember Session & Forgot Password */}
              <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                <label
                  className={cn(
                    'inline-flex items-center gap-2 cursor-pointer select-none',
                    isDark ? 'text-neutral-300' : 'text-neutral-700',
                  )}
                >
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-neutral-400 accent-brand-yellow"
                    {...register('rememberSession')}
                  />
                  <span>Remember session</span>
                </label>

                <Link
                  to="/forgot-password"
                  className={cn(
                    'font-semibold hover:underline',
                    isDark ? 'text-brand-yellow' : 'text-amber-700',
                  )}
                >
                  Forgot password?
                </Link>
              </div>

              {/* Primary Golden-Yellow Gradient Button (52px height, 14px radius) */}
              <button
                type="submit"
                disabled={!firebaseReady || isSubmitting}
                className="w-full h-[50px] sm:h-[54px] rounded-[14px] bg-gradient-to-r from-[#F5C400] via-[#ffd21e] to-[#e4b300] text-[#101113] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-lg shadow-brand-yellow/20 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(245,196,0,0.34)] active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none transition-all duration-200 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to ERP</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center gap-3 pt-1">
              <div className={cn('h-px flex-1', isDark ? 'bg-white/10' : 'bg-neutral-200')} />
              <span className="text-[11px] text-neutral-500">secure</span>
              <div className={cn('h-px flex-1', isDark ? 'bg-white/10' : 'bg-neutral-200')} />
            </div>

            <p
              className={cn(
                'text-[11px] text-center flex items-center justify-center gap-1.5',
                isDark ? 'text-neutral-400' : 'text-neutral-500',
              )}
            >
              <Shield className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
              <span>Protected by Firebase Authentication &amp; 6-digit PIN security</span>
            </p>
          </div>
        </div>
      </main>

      {/* Bottom Workshop Info Bar (Desktop & Tablet; compact on mobile) */}
      <footer
        className={cn(
          'relative z-10 w-full border-t backdrop-blur-md shrink-0',
          isDark
            ? 'border-white/10 bg-[#0c0e12] md:bg-black/65 text-neutral-300'
            : 'border-neutral-200 bg-white md:bg-white/85 lg:bg-black/65 lg:border-white/10 text-neutral-700 lg:text-neutral-200',
        )}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-2.5 flex flex-row items-center justify-between gap-2 text-[11px] sm:text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-0.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
              <span className="truncate">Bhiti Bazar, Ambedkar Nagar – 224212</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums font-semibold shrink-0">
              <Phone className="w-3.5 h-3.5 text-brand-yellow shrink-0" />
              <span>7905344974</span>
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-4 bg-brand-yellow -skew-x-12 inline-block" />
            <span className="w-2.5 h-4 bg-brand-yellow -skew-x-12 inline-block" />
            <span className="w-2.5 h-4 bg-brand-yellow -skew-x-12 inline-block" />
          </div>
        </div>
      </footer>
    </div>
  );
}
