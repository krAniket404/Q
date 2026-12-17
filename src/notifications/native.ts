import { NativeModules, Platform } from 'react-native';

/** The Android side of the notification engine (QNotificationsModule.kt). */
export interface QNotificationsNative {
  ensureChannels(): Promise<boolean>;
  canScheduleExact(): Promise<boolean>;
  openExactAlarmSettings(): void;
  scheduleAt(id: string, fireAtMs: number, title: string, body: string, kind: string, key: string, reason: string): Promise<boolean>;
  cancel(id: string): Promise<boolean>;
  cancelAll(): Promise<boolean>;
  listScheduled(): Promise<string>;
  drainFeedback(): Promise<string>;
  getLaunchNotification(): Promise<string | null>;
  showNow(title: string, body: string): Promise<boolean>;
}

/** Null on iOS or before the native app has been rebuilt, so everything degrades quietly. */
export const getNative = (): QNotificationsNative | null =>
  Platform.OS === 'android' && NativeModules.QNotifications ? (NativeModules.QNotifications as QNotificationsNative) : null;
