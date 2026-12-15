import { getDatabase } from '@/database/connection';
import { SETTING_KEYS } from '@/database/config';
import type { ThemeMode } from '@/theme';

export async function loadThemePreference(): Promise<ThemeMode> {
  const db = await getDatabase();

  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    SETTING_KEYS.THEME_MODE
  );

  const value = row?.value;
  return value === 'light' || value === 'dark' ? value : 'system';
}

export async function saveThemePreference(mode: ThemeMode): Promise<void> {
  const db = await getDatabase();

  await db.runAsync(
    `INSERT INTO settings (key, value, value_type, updated_at)
     VALUES (?, ?, 'string', ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       value_type = excluded.value_type,
       updated_at = excluded.updated_at`,
    SETTING_KEYS.THEME_MODE,
    mode,
    Date.now()
  );
}
