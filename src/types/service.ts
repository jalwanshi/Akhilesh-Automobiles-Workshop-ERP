import type { SoftDeletableEntity } from './common';

export interface WorkshopService extends SoftDeletableEntity {
  name: string;
  category: 'Repair' | 'Washing' | 'Maintenance' | 'Sales' | 'Other';
  defaultRatePaise: number;
  allowManualPrice: boolean;
  isActive: boolean;
  isSystemDefault: boolean;
}

export interface WashingPackage extends SoftDeletableEntity {
  name: string;
  description: string;
  chargePaise: number;
  isActive: boolean;
}

