import { NativeModules, Platform } from 'react-native';
import { BlockApp, BlockLogEntry, BlockerConfig, defaultBlockerConfig, sanitizeConfig, withRiskWindows } from './blocker';

const KEY = 'blocker_config_v1';
interface QBlockerNative {
  getLaunchableApps(): Promise<string>;
  hasUsageAccess(): Promise<boolean>;
  hasOverlayPermission(): Promise<boolean>;
  openUsageAccessSettings(): void;
  openOverlaySettings(): void;
  applyConfig(json: string): Promise<boolean>;
  getLog(): Promise<string>;
}

/** Null on iOS, or on an Android build made before the blocker was added, so the screen can say "rebuild the app". */
export const getBlocker = (): QBlockerNative | null =>
  Platform.OS === 'android' && NativeModules.QBlocker ? (NativeModules.QBlocker as QBlockerNative) : null;

export async function loadBlockerConfig(): Promise<BlockerConfig> {
  try {
    const raw = await NativeModules.SmsModule?.loadData(KEY);
    return raw ? sanitizeConfig(JSON.parse(raw)) : defaultBlockerConfig();
  } catch { return defaultBlockerConfig(); }
}

/** Saves the settings (the phone reads this same copy) and starts or stops the watcher. Resolves true when it is running. */
export async function saveBlockerConfig(c: BlockerConfig): Promise<boolean> {
  const clean = sanitizeConfig(c);
  const json = JSON.stringify(clean);
  try { await NativeModules.SmsModule?.saveData(KEY, json); } catch { /* storage unavailable */ }
  try { return (await getBlocker()?.applyConfig(json)) ?? false; } catch { return false; }
}

export interface BlockerStatus { available: boolean; usage: boolean; overlay: boolean; }
export async function getBlockerStatus(): Promise<BlockerStatus> {
  const n = getBlocker();
  if (!n) { return { available: false, usage: false, overlay: false }; }
  try { return { available: true, usage: await n.hasUsageAccess(), overlay: await n.hasOverlayPermission() }; } catch { return { available: true, usage: false, overlay: false }; }
}

export async function listApps(): Promise<BlockApp[]> {
  try { const raw = await getBlocker()?.getLaunchableApps(); const a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a.filter((x: any) => x && typeof x.pkg === 'string') : []; } catch { return []; }
}

export async function loadBlockLog(): Promise<BlockLogEntry[]> {
  try { const raw = await getBlocker()?.getLog(); const a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; } catch { return []; }
}

/**
 * Called after Q learns the user's risky hours. If the user chose "also block my risky hours",
 * the phone gets the fresh list; otherwise nothing is touched.
 */
export async function syncRiskWindows(windows: { weekday: number; startHour: number; endHour: number }[]): Promise<void> {
  try {
    if (!getBlocker()) { return; }
    const c = await loadBlockerConfig();
    if (!c.useRiskWindows) { return; }
    const next = withRiskWindows(c, windows);
    if (JSON.stringify(next.riskList) === JSON.stringify(c.riskList)) { return; }
    await saveBlockerConfig(next);
  } catch { /* the blocker keeps its last list */ }
}
