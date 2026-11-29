import React, { useState } from 'react';
import { KeyRound, Shield } from 'lucide-react';
import { useAuth } from './AuthContext';
import { Card, Badge } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export function SecurityManagementCard() {
  const { pinConfig, changeOwnerPassword, configurePin } = useAuth();
  const { showToast } = useToast();

  // Password Change State
  const [curPwdForPwd, setCurPwdForPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  // PIN Config State
  const [curPwdForPin, setCurPwdForPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinSaving, setPinSaving] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPwd !== confirmPwd) {
      showToast('New password and confirmation do not match.', 'error');
      return;
    }
    setPwdSaving(true);
    try {
      await changeOwnerPassword(curPwdForPwd, newPwd);
      setCurPwdForPwd('');
      setNewPwd('');
      setConfirmPwd('');
      showToast('Owner password updated successfully.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update password.', 'error');
    } finally {
      setPwdSaving(false);
    }
  };

  const handlePinSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(newPin)) {
      showToast('PIN must be exactly 6 digits.', 'error');
      return;
    }
    setPinSaving(true);
    try {
      await configurePin(curPwdForPin, newPin);
      setCurPwdForPin('');
      setNewPin('');
      showToast('6-digit PIN lock enabled and hashed securely.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to configure PIN.', 'error');
    } finally {
      setPinSaving(false);
    }
  };

  const handlePinDisable = async () => {
    if (!curPwdForPin) {
      showToast('Enter your current password to disable PIN lock.', 'warning');
      return;
    }
    setPinSaving(true);
    try {
      await configurePin(curPwdForPin, null);
      setCurPwdForPin('');
      setNewPin('');
      showToast('PIN lock disabled.', 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to disable PIN.', 'error');
    } finally {
      setPinSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-brand-yellow" />
          <div>
            <h3 className="text-base font-semibold text-ink-primary">Change Owner Password</h3>
            <p className="text-xs text-ink-muted">Requires current password reauthentication.</p>
          </div>
        </div>
        <form onSubmit={handlePasswordChange} className="space-y-3">
          <Input
            label="Current Password"
            type="password"
            value={curPwdForPwd}
            onChange={(e) => setCurPwdForPwd(e.target.value)}
            required
          />
          <Input
            label="New Password"
            type="password"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            required
          />
          <Input
            label="Confirm New Password"
            type="password"
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            required
          />
          <Button type="submit" isLoading={pwdSaving}>
            Update Password
          </Button>
        </form>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-brand-yellow" />
            <div>
              <h3 className="text-base font-semibold text-ink-primary">6-Digit PIN Lock</h3>
              <p className="text-xs text-ink-muted">
                Auto-locks after 15 mins inactivity. Stored as PBKDF2 hash.
              </p>
            </div>
          </div>
          <Badge variant={pinConfig.pinEnabled ? 'success' : 'neutral'}>
            {pinConfig.pinEnabled ? 'Enabled' : 'Disabled'}
          </Badge>
        </div>

        <form onSubmit={handlePinSave} className="space-y-3">
          <Input
            label="Current Account Password"
            type="password"
            value={curPwdForPin}
            onChange={(e) => setCurPwdForPin(e.target.value)}
            required
          />
          <Input
            label={pinConfig.pinEnabled ? 'New 6-Digit PIN' : 'Set 6-Digit PIN'}
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="••••••"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            required
          />
          <div className="flex items-center gap-2 flex-wrap">
            <Button type="submit" isLoading={pinSaving}>
              {pinConfig.pinEnabled ? 'Update PIN' : 'Enable PIN Lock'}
            </Button>
            {pinConfig.pinEnabled && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void handlePinDisable()}
                disabled={pinSaving}
              >
                Disable PIN
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}

