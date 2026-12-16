import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Player } from './types';

const REMINDER_TAG = 'ascend-daily-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('quest', {
      name: 'Daily Quest',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#4FC3FF',
      vibrationPattern: [0, 200, 100, 200],
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Replace the daily reminder with one at the chosen time. Works fully on the phone, no server needed. */
export async function scheduleDailyReminder(hour: number, minute: number) {
  const ok = await ensurePermission();
  if (!ok) return false;
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((n) => n.content.data?.tag === REMINDER_TAG)
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '[SYSTEM] Daily Quest has arrived',
      body: '20 pushups and 30 ab reps await. Complete the quest to keep your streak.',
      data: { tag: REMINDER_TAG },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: 'quest',
    },
  });
  return true;
}

/**
 * The Expo push token lets the other phone alert this one.
 * It needs an EAS project id (free Expo account) and a real device; otherwise we return null
 * and the app still works, showing the rival's progress when it syncs.
 */
export async function getPushToken(): Promise<string | null> {
  try {
    if (!Device.isDevice) return null;
    const projectId =
      (Constants.expoConfig?.extra as any)?.eas?.projectId ?? (Constants as any).easConfig?.projectId;
    if (!projectId) return null;
    const ok = await ensurePermission();
    if (!ok) return null;
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch {
    return null;
  }
}

/** Send an alert to the other members through Expo's free push service. */
export async function alertRivals(players: Player[], selfId: string, title: string, body: string) {
  const to = players.filter((p) => p.id !== selfId && p.pushToken).map((p) => p.pushToken as string);
  if (to.length === 0) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(to.map((t) => ({ to: t, title, body, sound: 'default', channelId: 'quest' }))),
    });
  } catch {
    // Best effort: the rival still sees the result next time their app syncs.
  }
}
