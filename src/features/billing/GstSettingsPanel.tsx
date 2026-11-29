import React, { useEffect, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import {
  DEFAULT_GST_SETTINGS,
  getGstSettings,
  saveGstSettings,
} from './billingService';
import type { GstBusinessSettings } from '@/types/billing';
import { Card, Badge } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/FormControls';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';

export function GstSettingsPanel() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<GstBusinessSettings>(DEFAULT_GST_SETTINGS);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    void getGstSettings().then(setSettings);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveGstSettings(settings);
      showToast('GST & Invoice settings saved.', 'success');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Invalid GST settings.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="w-5 h-5 text-brand-yellow" />
          <div>
            <h3 className="text-base font-semibold text-ink-primary">GST &amp; Invoice Settings</h3>
            <p className="text-xs text-ink-muted">
              Default is Non-GST. Valid GSTIN and Legal Name are required before enabling GST.
            </p>
          </div>
        </div>
        <Badge variant={settings.gstEnabled ? 'success' : 'neutral'}>
          {settings.gstEnabled ? 'GST Enabled' : 'Non-GST Default'}
        </Badge>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <label className="inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            className="w-4 h-4 accent-brand-yellow"
            checked={settings.gstEnabled}
            onChange={(e) => setSettings((s) => ({ ...s, gstEnabled: e.target.checked }))}
          />
          <span>Enable GST Invoicing</span>
        </label>

        {settings.gstEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="GSTIN (15-character)"
              placeholder="e.g. 09ABCDE1234F1Z5"
              className="uppercase tabular-nums"
              maxLength={15}
              value={settings.gstin}
              onChange={(e) => setSettings((s) => ({ ...s, gstin: e.target.value.toUpperCase() }))}
              required
            />
            <Input
              label="GST Registered Legal Name"
              placeholder="Akhilesh Automobiles"
              value={settings.gstLegalName}
              onChange={(e) => setSettings((s) => ({ ...s, gstLegalName: e.target.value }))}
              required
            />
          </div>
        )}

        <Textarea
          label="Invoice Terms & Conditions"
          rows={2}
          value={settings.termsAndConditions}
          onChange={(e) => setSettings((s) => ({ ...s, termsAndConditions: e.target.value }))}
        />

        <Input
          label="Invoice Thank You Message"
          value={settings.thankYouMessage}
          onChange={(e) => setSettings((s) => ({ ...s, thankYouMessage: e.target.value }))}
        />

        <Button type="submit" isLoading={isSaving}>
          Save Invoice &amp; GST Settings
        </Button>
      </form>
    </Card>
  );
}

