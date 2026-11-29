import { useState } from 'react';
import { Database } from 'lucide-react';
import { usePreferences } from '@/app/PreferencesContext';
import { cn } from '@/utils/cn';
import { seedAllModulesDemoData } from '@/services/demoSeedService';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { useToast } from '@/components/common/Toast';
import { BusinessSettingsPanel } from './BusinessSettingsPanel';
import { GstSettingsPanel } from '@/features/billing/GstSettingsPanel';
import { ServicesManagementPanel } from '@/features/services/ServicesManagementPanel';
import { SecurityManagementCard } from '@/features/auth/SecurityManagementCard';
import { RecycleBinPanel } from '@/features/recycleBin/RecycleBinPanel';

type SettingsTab = 'business' | 'gst' | 'services' | 'security' | 'recycleBin';

export function SettingsPage() {
  const { t } = usePreferences();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<SettingsTab>('business');
  const [seeding, setSeeding] = useState(false);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await seedAllModulesDemoData();
      showToast(
        `Sample data loaded: ${res.customers} customers, ${res.bikes} bikes, ${res.products} products, ${res.jobCards} job cards, ${res.invoices} invoice, ${res.suppliers} supplier, ${res.expenses} expense!`,
        'success',
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to seed sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        actions={<Badge variant="yellow">Owner Settings</Badge>}
      />

      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        {(
          [
            { key: 'business', labelKey: 'settings.tabs.business' },
            { key: 'gst', labelKey: 'settings.tabs.gst' },
            { key: 'services', labelKey: 'settings.tabs.services' },
            { key: 'security', labelKey: 'settings.tabs.security' },
            { key: 'recycleBin', labelKey: 'Recycle Bin' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'px-3.5 py-1.5 rounded-control text-xs font-medium',
              activeTab === tab.key
                ? 'bg-brand-yellow text-brand-black font-semibold'
                : 'text-ink-secondary hover:bg-surface-muted',
            )}
          >
            {tab.key === 'recycleBin' ? 'Recycle Bin' : t(tab.labelKey)}
          </button>
        ))}
      </div>

      {activeTab === 'business' && (
        <div className="space-y-6">
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-brand-yellow/35">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-ink-primary">
                Load Sample Test Data (All Modules)
              </p>
              <p className="text-xs text-ink-muted">
                Seeds sample Customers, Bikes, Inventory (In-Stock, Low-Stock, Out-of-Stock), Suppliers, Job Cards, Invoices, Payments, and Expenses so you can test every feature.
              </p>
            </div>
            <Button
              size="sm"
              leftIcon={<Database className="w-4 h-4" />}
              isLoading={seeding}
              onClick={() => void handleSeedDemo()}
              className="shrink-0"
            >
              Seed Sample Data
            </Button>
          </Card>
          <BusinessSettingsPanel />
        </div>
      )}
      {activeTab === 'gst' && <GstSettingsPanel />}
      {activeTab === 'services' && <ServicesManagementPanel />}
      {activeTab === 'security' && <SecurityManagementCard />}
      {activeTab === 'recycleBin' && <RecycleBinPanel />}
    </div>
  );
}

