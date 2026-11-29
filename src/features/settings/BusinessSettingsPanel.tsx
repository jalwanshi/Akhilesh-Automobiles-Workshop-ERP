import React, { useEffect, useRef, useState } from 'react';
import { Building2, Clock, Globe, Upload } from 'lucide-react';
import { usePreferences } from '@/app/PreferencesContext';
import {
  DEFAULT_BUSINESS_SETTINGS,
  formatTime24To12AmPm,
  loadBusinessSettings,
  saveBusinessSettings,
  validateAndEncodeLogoFile,
  type BusinessSettingsData,
} from './settingsService';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Select, Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export function BusinessSettingsPanel() {
  const { language, setLanguage, t } = usePreferences();
  const { showToast } = useToast();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<BusinessSettingsData>(DEFAULT_BUSINESS_SETTINGS);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    void loadBusinessSettings().then(setForm);
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await validateAndEncodeLogoFile(file);
      setForm((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      showToast('Logo validated and ready to save.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Invalid logo file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveBusinessSettings(form);
      showToast('Business & regional settings saved.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <Card className="space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border-subtle">
          <Building2 className="w-5 h-5 text-brand-yellow" />
          <h3 className="text-base font-semibold">{t('settings.businessProfile')}</h3>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-16 h-16 rounded-control border border-border-subtle bg-surface-canvas flex items-center justify-center overflow-hidden shrink-0">
            {form.logoDataUrl ? (
              <img src={form.logoDataUrl} alt="Shop Logo" className="w-full h-full object-contain" />
            ) : (
              <span className="font-black text-lg text-brand-yellow">AA</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/svg+xml,image/webp"
              className="hidden"
              onChange={(e) => void handleLogoUpload(e)}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              leftIcon={<Upload className="w-4 h-4" />}
              onClick={() => logoInputRef.current?.click()}
            >
              Upload Logo (Max 150KB)
            </Button>
            {form.logoDataUrl && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setForm((f) => ({ ...f, logoDataUrl: null }))}
              >
                Reset to Default
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Business Name"
            value={form.businessName}
            onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
            required
          />
          <Input
            label="Owner Name"
            value={form.ownerName}
            onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))}
            required
          />
          <Input
            label="Shop Mobile"
            type="tel"
            maxLength={10}
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            required
          />
          <Input
            label="Shop Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            required
          />
          <Input
            label="Landmark"
            value={form.landmark}
            onChange={(e) => setForm((f) => ({ ...f, landmark: e.target.value }))}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink-primary">
              Invoice Accent Colour
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.invoiceAccentColor}
                onChange={(e) => setForm((f) => ({ ...f, invoiceAccentColor: e.target.value }))}
                className="h-11 w-14 rounded-control border border-border-subtle cursor-pointer"
              />
              <span className="text-xs font-mono text-ink-muted">{form.invoiceAccentColor}</span>
            </div>
          </div>
        </div>

        <Textarea
          label="Shop Address"
          rows={2}
          value={form.address}
          onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
          required
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-border-subtle">
            <Clock className="w-5 h-5 text-brand-yellow" />
            <h3 className="text-base font-semibold">Hours, Financial Year &amp; Targets</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={`${t('settings.openingTime')} (${formatTime24To12AmPm(form.openingTime)})`}
              type="time"
              value={form.openingTime}
              onChange={(e) => setForm((f) => ({ ...f, openingTime: e.target.value }))}
            />
            <Input
              label={`${t('settings.closingTime')} (${formatTime24To12AmPm(form.closingTime)})`}
              type="time"
              value={form.closingTime}
              onChange={(e) => setForm((f) => ({ ...f, closingTime: e.target.value }))}
            />
            <Select
              label={t('settings.financialYear')}
              value={form.financialYearLabel}
              onChange={(e) => setForm((f) => ({ ...f, financialYearLabel: e.target.value }))}
              options={[
                { value: '2025-26', label: 'FY 2025-26 (Apr – Mar)' },
                { value: '2026-27', label: 'FY 2026-27 (Apr – Mar)' },
                { value: '2027-28', label: 'FY 2027-28 (Apr – Mar)' },
              ]}
            />
            <Input
              label="Daily Job Card Target"
              type="number"
              min="0"
              value={String(form.dailyJobCardTarget)}
              onChange={(e) =>
                setForm((f) => ({ ...f, dailyJobCardTarget: Number(e.target.value) || 0 }))
              }
            />
          </div>

          <Input
            label="Daily Revenue Target (₹)"
            type="number"
            min="0"
            value={String(form.dailyRevenueTargetPaise / 100)}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                dailyRevenueTargetPaise: Math.round((Number(e.target.value) || 0) * 100),
              }))
            }
            hint="Changing the financial year never resets Job Card or Invoice sequential numbers."
          />
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-border-subtle">
            <Globe className="w-5 h-5 text-brand-yellow" />
            <h3 className="text-base font-semibold">Language &amp; Regional</h3>
          </div>

          <Select
            label={t('settings.language')}
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'en' | 'hi')}
            options={[
              { value: 'en', label: 'English' },
              { value: 'hi', label: 'हिन्दी (Hindi)' },
            ]}
          />

          <div className="p-3 rounded-control bg-surface-canvas border border-border-subtle text-xs space-y-1">
            <p className="font-semibold text-ink-primary">{t('settings.regionalFormats')}</p>
            <p className="text-ink-muted">
              User-entered customer names, bike models, and descriptions are preserved as entered
              and never auto-translated.
            </p>
          </div>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button type="submit" isLoading={isSaving}>
          Save All Business Settings
        </Button>
      </div>
    </form>
  );
}

