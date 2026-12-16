import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const REMINDER_TAG = 'duolvl-daily-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** The app (Android/iPhone build) schedules its own daily reminder; the web version uses ntfy instead. */
export const localReminders = true;
export const needsHomeScreenInstall = () => false;

async function ensurePermission(): Promise<boolean> {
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

/** Replace the daily reminder with one at the chosen time. Runs entirely on the phone. */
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
