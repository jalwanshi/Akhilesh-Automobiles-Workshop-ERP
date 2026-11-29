export type NotificationType =
  | 'NewJobCard'
  | 'BikeReady'
  | 'PaymentPending'
  | 'PaymentReceived'
  | 'LowStock'
  | 'SupplierDue'
  | 'ServiceDue'
  | 'DailySummary'
  | 'DailyClosingReminder'
  | 'BackupCompleted'
  | 'BackupFailed';

export type NotificationPriority = 'low' | 'medium' | 'high';

export interface ErpNotification {
  id: string; // Deterministic ID prevents duplicate alerts for same event
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  relatedRecordId: string | null;
  relatedRoute: string | null;
  priority: NotificationPriority;
}

export interface ServiceReminderItem {
  bikeId: string;
  registrationNumber: string;
  bikeModel: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  dueDate: string;
  overdueDays: number;
  intervalDays: number | null;
}

