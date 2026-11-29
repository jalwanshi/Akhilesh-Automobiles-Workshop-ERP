import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { useAuth } from './AuthContext';
import { WorkshopLogo } from '@/components/layout/WorkshopLogo';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

const resetSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

type ResetFormValues = z.infer<typeof resetSchema>;

export function ForgotPasswordPage() {
  const { sendResetEmail, firebaseReady } = useAuth();
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (values: ResetFormValues) => {
    setErrorMsg(null);
    try {
      await sendResetEmail(values.email);
      setSent(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-surface-canvas">
      <div className="w-full max-w-md bg-surface-card border border-border-subtle rounded-card p-6 sm:p-8 shadow-card space-y-6">
        <WorkshopLogo />

        <div>
          <h1 className="text-xl font-bold text-ink-primary">Reset Owner Password</h1>
          <p className="text-sm text-ink-muted mt-1">
            We will send a password reset link to the registered owner email.
          </p>
        </div>

        {sent ? (
          <div className="p-4 rounded-control bg-status-success-bg text-status-success text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Reset email sent</p>
              <p className="mt-1 text-xs">
                Check your inbox (and spam folder) for the Firebase password reset link.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {errorMsg && (
              <div className="p-3 rounded-control bg-status-danger-bg text-status-danger text-sm">
                {errorMsg}
              </div>
            )}
            <Input
              label="Owner Email"
              type="email"
              placeholder="owner@example.com"
              leftIcon={<Mail className="w-4 h-4" />}
              error={errors.email?.message}
              required
              {...register('email')}
            />
            <Button
              type="submit"
              className="w-full"
              size="lg"
              isLoading={isSubmitting}
              disabled={!firebaseReady}
            >
              Send Reset Link
            </Button>
          </form>
        )}

        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-secondary hover:text-ink-primary"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}

