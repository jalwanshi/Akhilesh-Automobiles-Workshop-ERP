import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellOff,
  CheckCheck,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import { formatDateIN, formatTime12h } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { ErpNotification, ServiceReminderItem } from '@/types/notification';
import {
  getBrowserNotificationStatus,
  listServiceReminders,
  markAllNotificationsRead,
  markNotificationRead,
  requestBrowserNotificationPermission,
  setBrowserNotificationsEnabled,
  syncOperationalAlerts,
  type BrowserNotifSupportState,
} from './notificationService';
import {
  buildWhatsAppTemplate,
  type WhatsAppTemplateKey,
} from './whatsappTemplates';
import { WhatsAppSendModal } from './WhatsAppSendModal';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { EmptyState, Skeleton } from '@/components/common/Feedback';
import { Select } from '@/components/common/FormControls';
import { useToast } from '@/components/common/Toast';

type NotifTab = 'alerts' | 'reminders' | 'templates';

export function NotificationsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<NotifTab>('alerts');
  const [notifications, setNotifications] = useState<ErpNotification[]>([]);
  const [reminders, setReminders] = useState<ServiceReminderItem[]>([]);
  const [reminderFilter, setReminderFilter] = useState<'all' | 'dueSoon' | 'overdue'>('all');
  const [isLoading, setIsLoading] = useState(true);

  const [browserState, setBrowserState] = useState<{
    permission: BrowserNotifSupportState;
    enabled: boolean;
  }>(() => getBrowserNotificationStatus());

  // WhatsApp Send Modal
  const [waOpen, setWaOpen] = useState(false);
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<WhatsAppTemplateKey>('jobCardCreated');

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [notifs, rems] = await Promise.all([
        syncOperationalAlerts(),
        listServiceReminders(),
      ]);
      setNotifications(notifs);
      setReminders(rems);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const filteredReminders = useMemo(() => {
    if (reminderFilter === 'overdue') return reminders.filter((r) => r.overdueDays > 0);
    if (reminderFilter === 'dueSoon') return reminders.filter((r) => r.overdueDays === 0);
    return reminders;
  }, [reminders, reminderFilter]);

  const handleRequestBrowserPermission = async () => {
    const res = await requestBrowserNotificationPermission();
    setBrowserState(getBrowserNotificationStatus());
    if (res === 'granted') showToast('Browser notifications enabled.', 'success');
    else if (res === 'denied') showToast('Permission denied in browser settings.', 'warning');
    else if (res === 'unsupported') showToast('Browser notifications not supported.', 'info');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reminders & Notifications"
        subtitle={`Unread Alerts: ${unreadCount} • Service Reminders & WhatsApp Click-to-Chat`}
        actions={
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                leftIcon={<CheckCheck className="w-4 h-4" />}
                onClick={() => void markAllNotificationsRead().then(loadAll)}
              >
                Mark All Read
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={() => void loadAll()}
            >
              Sync Alerts
            </Button>
          </div>
        }
      />

      {/* Browser Notification Permission Bar */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-sm">
          {browserState.permission === 'granted' && browserState.enabled ? (
            <Bell className="w-5 h-5 text-status-success shrink-0" />
          ) : (
            <BellOff className="w-5 h-5 text-ink-muted shrink-0" />
          )}
          <div>
            <p className="font-semibold">Browser Push Notifications</p>
            <p className="text-xs text-ink-muted">
              Status: <span className="capitalize font-medium">{browserState.permission}</span>
              {browserState.permission === 'denied' && ' (Unblock in browser site settings)'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {browserState.permission === 'default' && (
            <Button size="sm" onClick={() => void handleRequestBrowserPermission()}>
              Enable Browser Alerts
            </Button>
          )}
          {browserState.permission === 'granted' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const next = !browserState.enabled;
                setBrowserNotificationsEnabled(next);
                setBrowserState(getBrowserNotificationStatus());
              }}
            >
              {browserState.enabled ? 'Pause Alerts' : 'Resume Alerts'}
            </Button>
          )}
        </div>
      </Card>

      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        {(
          [
            { key: 'alerts', label: `ERP Notifications (${unreadCount} unread)` },
            { key: 'reminders', label: `Service Reminders (${reminders.length})` },
            { key: 'templates', label: 'WhatsApp Templates' },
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
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : activeTab === 'alerts' ? (
        notifications.length === 0 ? (
          <EmptyState
            title="All caught up!"
            description="No pending alerts. Operational alerts appear here automatically."
          />
        ) : (
          <Card padding="none">
            <ul className="divide-y divide-border-subtle">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  onClick={() => {
                    void markNotificationRead(n.id).then(() => {
                      if (n.relatedRoute) navigate(n.relatedRoute);
                      else void loadAll();
                    });
                  }}
                  className={cn(
                    'p-4 flex items-start justify-between gap-3 cursor-pointer hover:bg-surface-muted/40 transition-colors',
                    !n.read && 'bg-brand-yellow-soft/30',
                  )}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{n.title}</span>
                      <Badge
                        variant={
                          n.priority === 'high'
                            ? 'danger'
                            : n.priority === 'medium'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {n.priority}
                      </Badge>
                      {!n.read && <Badge variant="yellow">New</Badge>}
                    </div>
                    <p className="text-xs text-ink-secondary">{n.message}</p>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {formatDateIN(n.createdAt)} • {formatTime12h(n.createdAt)}
                    </p>
                  </div>
                  {!n.read && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        void markNotificationRead(n.id).then(loadAll);
                      }}
                    >
                      Mark Read
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )
      ) : activeTab === 'reminders' ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'dueSoon', label: 'Upcoming / Due' },
                { key: 'overdue', label: 'Overdue' },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setReminderFilter(f.key)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-medium border',
                  reminderFilter === f.key
                    ? 'bg-brand-yellow text-brand-black border-brand-yellow font-semibold'
                    : 'bg-surface-card text-ink-secondary border-border-subtle',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredReminders.length === 0 ? (
            <EmptyState
              title="No service reminders scheduled"
              description="Service due dates set on bikes will appear here for WhatsApp reminders."
            />
          ) : (
            <Card padding="none">
              <ul className="divide-y divide-border-subtle">
                {filteredReminders.map((r) => (
                  <li
                    key={r.bikeId}
                    className="p-4 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums">{r.registrationNumber}</span>
                        {r.overdueDays > 0 && (
                          <Badge variant="danger">{r.overdueDays}d overdue</Badge>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted">
                        {r.customerName} ({r.customerMobile}) • Due: {formatDateIN(r.dueDate)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<MessageCircle className="w-4 h-4" />}
                      onClick={() => {
                        setWaPhone(r.customerMobile);
                        setWaMessage(
                          buildWhatsAppTemplate('serviceDue', {
                            customerName: r.customerName,
                            bikeReg: r.registrationNumber,
                            dueDate: r.dueDate,
                          }),
                        );
                        setWaOpen(true);
                      }}
                    >
                      Remind
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      ) : (
        <Card className="space-y-4">
          <Select
            label="Preview WhatsApp Template"
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value as WhatsAppTemplateKey)}
            options={[
              { value: 'jobCardCreated', label: 'Job Card Created' },
              { value: 'bikeReady', label: 'Bike Ready for Delivery' },
              { value: 'paymentReceipt', label: 'Payment Receipt' },
              { value: 'bikeDelivered', label: 'Bike Delivered' },
              { value: 'paymentDue', label: 'Payment Due Reminder' },
              { value: 'serviceDue', label: 'Service Due Reminder' },
            ]}
          />
          <pre className="p-3.5 rounded-control bg-surface-canvas border border-border-subtle text-xs whitespace-pre-wrap font-sans">
            {buildWhatsAppTemplate(selectedTemplate, {
              customerName: 'Customer Name',
              bikeReg: 'UP45AB1234',
              jobCardNumber: 'AA-2026-0001',
              services: ['General Service', 'Bike Washing'],
              jobStatus: 'In Progress',
              amountPaise: 120000,
              receiptNumber: 'AA-RCP-2026-0001',
            })}
          </pre>
          <Button
            leftIcon={<MessageCircle className="w-4 h-4" />}
            onClick={() => {
              setWaPhone('');
              setWaMessage(
                buildWhatsAppTemplate(selectedTemplate, {
                  customerName: 'Customer',
                  bikeReg: 'UP45AB1234',
                  jobCardNumber: 'AA-2026-0001',
                }),
              );
              setWaOpen(true);
            }}
          >
            Compose &amp; Send Manually
          </Button>
        </Card>
      )}

      <WhatsAppSendModal
        isOpen={waOpen}
        onClose={() => setWaOpen(false)}
        defaultPhone={waPhone}
        defaultMessage={waMessage}
      />
    </div>
  );
}

