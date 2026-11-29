export type ThemeMode = 'light' | 'dark';
export type LanguageCode = 'en' | 'hi';

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  _version: number;
  deviceId?: string;
}

export interface SoftDeletableEntity extends BaseEntity {
  isDeleted: boolean;
  deletedAt: string | null;
}

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

