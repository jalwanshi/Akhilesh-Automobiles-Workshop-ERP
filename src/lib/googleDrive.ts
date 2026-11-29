const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const BACKUP_FOLDER_NAME = 'Akhilesh-Automobiles-Backups';
const RETENTION_DAYS = 90;

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  sizeBytes: number;
}

interface GisTokenResponse {
  access_token?: string;
  error?: string;
}

interface GisTokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GisTokenResponse) => void;
          }) => GisTokenClient;
        };
      };
    };
  }
}

let inMemoryAccessToken: string | null = null;

export function isGoogleDriveConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
}

export function hasDriveToken(): boolean {
  return Boolean(inMemoryAccessToken);
}

async function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services script.'));
    document.head.appendChild(script);
  });
}

export async function authorizeGoogleDrive(): Promise<string> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  if (!clientId) {
    throw new Error('VITE_GOOGLE_CLIENT_ID is not configured in environment variables.');
  }
  await loadGisScript();

  return new Promise<string>((resolve, reject) => {
    const client = window.google!.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error ?? 'Google Drive authorization failed.'));
          return;
        }
        inMemoryAccessToken = resp.access_token;
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: inMemoryAccessToken ? '' : 'consent' });
  });
}

async function ensureBackupFolder(token: string): Promise<string> {
  const q = encodeURIComponent(
    `name='${BACKUP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!searchRes.ok) throw new Error('Unable to search Google Drive folders.');
  const searchJson = (await searchRes.json()) as { files?: Array<{ id: string }> };
  if (searchJson.files && searchJson.files.length > 0) {
    return searchJson.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) throw new Error('Unable to create Google Drive backup folder.');
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadBackupToDrive(
  filename: string,
  jsonContent: string,
): Promise<DriveBackupFile> {
  if (!inMemoryAccessToken) {
    await authorizeGoogleDrive();
  }
  const token = inMemoryAccessToken!;
  const folderId = await ensureBackupFolder(token);

  const boundary = '-------aa_erp_backup_boundary';
  const metadata = JSON.stringify({
    name: filename,
    parents: [folderId],
    mimeType: 'application/json',
  });

  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${jsonContent}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );

  if (!res.ok) {
    throw new Error(`Google Drive upload failed (HTTP ${res.status}).`);
  }

  const uploaded = (await res.json()) as {
    id?: string;
    name?: string;
    createdTime?: string;
    size?: string;
  };
  if (!uploaded.id) {
    throw new Error('Google Drive did not confirm file ID.');
  }

  return {
    id: uploaded.id,
    name: uploaded.name ?? filename,
    createdTime: uploaded.createdTime ?? new Date().toISOString(),
    sizeBytes: Number(uploaded.size ?? jsonContent.length),
  };
}

export async function listDriveBackups(): Promise<DriveBackupFile[]> {
  if (!inMemoryAccessToken) return [];
  const token = inMemoryAccessToken;
  const folderId = await ensureBackupFolder(token);
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime desc&fields=files(id,name,createdTime,size)`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error('Failed to list Google Drive backups.');
  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; createdTime: string; size?: string }>;
  };
  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    createdTime: f.createdTime,
    sizeBytes: Number(f.size ?? 0),
  }));
}

export async function downloadDriveBackup(fileId: string): Promise<string> {
  if (!inMemoryAccessToken) await authorizeGoogleDrive();
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${inMemoryAccessToken!}` },
  });
  if (!res.ok) throw new Error('Failed to download backup from Google Drive.');
  return res.text();
}

/**
 * Deletes Drive backups older than 90 days while always keeping at least the latest 3 backups.
 */
export async function cleanupExpiredDriveBackups(): Promise<number> {
  if (!inMemoryAccessToken) return 0;
  const files = await listDriveBackups();
  if (files.length <= 3) return 0;

  const cutoffMs = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let deleted = 0;

  // Keep newest 3 unconditionally
  for (let i = 3; i < files.length; i++) {
    const f = files[i];
    if (new Date(f.createdTime).getTime() < cutoffMs) {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${f.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${inMemoryAccessToken}` },
      });
      if (res.ok) deleted += 1;
    }
  }
  return deleted;
}

