import { Directory, File, Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';

import {
  createBackup,
  validateBackup,
  type BackupEnvelope,
} from './backupService';

export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

export async function readBackupFile(
  file: File
): Promise<BackupEnvelope> {
  if (
    !file.exists ||
    !file.size ||
    file.size > MAX_BACKUP_BYTES
  ) {
    throw new Error('Backup is empty, unreadable or too large.');
  }

  const text = await file.text();

  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON backup file.');
  }

  return validateBackup(parsed);
}

export async function saveBackupFile(
  backup: BackupEnvelope,
  kind: 'backup' | 'recovery' = 'backup'
): Promise<File> {
  const directory = new Directory(
    Paths.document, 'budget-tracker-backups'
  );

  directory.create({
    intermediates: true,
    idempotent: true,
  });

  const name = `budget-tracker-${kind}-${Date.now()}-${Crypto.randomUUID()}.json`;

  const file = new File(directory, name);

  file.create();

  try {
    await file.write(JSON.stringify(backup));

    const verified = await readBackupFile(file);

    if (verified.checksum !== backup.checksum) {
      throw new Error('Backup verification failed.');
    }

    return file;
  } catch (error) {
    if (file.exists) {
      file.delete();
    }
    throw error;
  }
}

export async function shareBackupFile(
  file: File
): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is unavailable.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save Budget Tracker backup',
  });
}

export async function exportBackup(): Promise<void> {
  const backup = await createBackup();
  const file = await saveBackupFile(backup);
  await shareBackupFile(file);
}

export async function pickBackup():
  Promise<BackupEnvelope | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) {
    return null;
  }

  const file = new File(result.assets[0].uri);

  return readBackupFile(file);
}
