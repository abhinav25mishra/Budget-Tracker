import * as Notifications from 'expo-notifications';

import { getDatabase } from '@/database/connection';

import {
  listRecharges,
  type Recharge,
} from '@/services/rechargeService';

import {
  daysUntilExpiry,
  rechargeReminderTime,
} from '@/utils/rechargeDates';

const CHANNEL = 'recharge-reminders';
const PREFIX = 'bt-recharge-plan-';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface RechargeNotificationStatus {
  granted: boolean;
  scheduled: number;
}

let queue: Promise<unknown> = Promise.resolve();

function serial<T>(work: () => Promise<T>): Promise<T> {
  const task = queue.then(work, work);
  queue = task.then(() => undefined, () => undefined);
  return task;
}

async function ensureChannel(): Promise<string | undefined> {
  return Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Recharge reminders',
    // eslint-disable-next-line import/namespace -- Expo SDK 58 public enum
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    enableVibrate: true,
  }).then(() => CHANNEL).catch((error: unknown) => {
    if (!String(error).includes('NullPointerException')) {
      throw error;
    }
    return undefined;
  });
}

function identifier(plan: Recharge): string {
  return PREFIX + plan.id;
}

function fingerprint(plan: Recharge): string {
  return JSON.stringify([
    plan.name,
    plan.expiry_date,
    plan.reminder_days,
    rechargeReminderTime(
      plan.expiry_date,
      plan.reminder_days
    ),
  ]);
}

async function remember(
  plan: Recharge,
  timestamp: number
): Promise<void> {
  const db = await getDatabase();

  await db.runAsync(
    `UPDATE recharges SET reminder_at = ?
     WHERE id = ? AND status = 'active'
       AND name = ? AND expiry_date = ?
       AND reminder_days = ?`,
    timestamp,
    plan.id,
    plan.name,
    plan.expiry_date,
    plan.reminder_days
  );
}

export function syncRechargeNotifications(
  requestPermission = false
): Promise<RechargeNotificationStatus> {
  return serial(async () => {
    const channelId = await ensureChannel();

    let permission = await Notifications.getPermissionsAsync();

    if (!permission.granted && requestPermission) {
      permission = await Notifications.requestPermissionsAsync();
    }

    const plans = (await listRecharges()).filter(
      (plan) =>
        plan.status === 'active' &&
        daysUntilExpiry(plan.expiry_date) >= 0
    );

    const active = new Map(
      plans.map((plan) => [identifier(plan), plan])
    );

    const pending =
      await Notifications.getAllScheduledNotificationsAsync();

    const valid = new Set<string>();

    for (const notification of pending) {
      const id = notification.identifier;

      if (!id.startsWith(PREFIX)) {
        continue;
      }

      const plan = active.get(id);

      if (
        !plan ||
        notification.content.data?.fingerprint !== fingerprint(plan)
      ) {
        await Notifications.cancelScheduledNotificationAsync(id);
        continue;
      }

      valid.add(id);

      const scheduledFor =
        notification.content.data?.scheduledFor;

      if (
        plan.reminder_at === null &&
        typeof scheduledFor === 'number'
      ) {
        await remember(plan, scheduledFor);
      }
    }

    if (!permission.granted) {
      return { granted: false, scheduled: valid.size };
    }

    for (const plan of plans) {
      const id = identifier(plan);

      if (valid.has(id)) {
        continue;
      }

      const now = Date.now();

      const due = rechargeReminderTime(
        plan.expiry_date,
        plan.reminder_days
      );

      if (
        due <= now &&
        plan.reminder_at !== null &&
        plan.reminder_at <= now
      ) {
        continue;
      }

      const scheduledFor = Math.max(
        due,
        now + 15000
      );

      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: {
          title: 'Recharge expiry reminder',
          body: `${plan.name} expires on ${plan.expiry_date}.`,
          sound: 'default',
          data: {
            rechargeId: plan.id,
            fingerprint: fingerprint(plan),
            scheduledFor,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(scheduledFor),
          ...(channelId ? { channelId } : {}),
        },
      });

      await remember(plan, scheduledFor);
      valid.add(id);
    }

    return {
      granted: true,
      scheduled: valid.size,
    };
  });
}

export function sendRechargeTestNotification(): Promise<void> {
  return serial(async () => {
    const channelId = await ensureChannel();

    const permission =
      await Notifications.requestPermissionsAsync();

    if (!permission.granted) {
      throw new Error(
        'Enable notifications in Android settings.'
      );
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Budget Tracker',
        body: 'Your recharge reminders are working!',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 10,
        repeats: false,
        ...(channelId ? { channelId } : {}),
      },
    });
  });
}
