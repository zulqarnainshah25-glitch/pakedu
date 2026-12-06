import { App as CapacitorApp } from '@capacitor/app';
import { logger } from './logger';
import {
  isCapacitorNativeApp,
  isElectronDesktopApp,
  isStandaloneSmsApp,
  type PlatformDetectionOverride,
} from './platform';

export const APP_UPDATE_FEED_URL =
  'https://script.google.com/macros/s/AKfycbwk5vJv4Ch67AzHb3w2aeTUsRRt-ahg7FNvzKhvZ9A48R8Dir8FVSkhCcQkmyZyhmzcgg/exec';

export interface AppBinaryReleaseInfo {
  version: string;
  url: string;
  release_notes?: string;
}

export interface AppUpdateFeedResponse {
  apk: AppBinaryReleaseInfo | null;
  exe: AppBinaryReleaseInfo | null;
}

export interface AppUpdateCheckResult {
  checked: boolean;
  offline?: boolean;
  hasUpdate: boolean;
  platform?: 'apk' | 'exe' | 'web';
  currentVersion?: string;
  latestVersion?: string;
  downloadUrl?: string;
  releaseNotes?: string;
}

export function getBundledPackageVersion(): string {
  try {
    // Statically replaced by Vite `define` from package.json `version`
    return process.env.APP_VERSION || '1.0.6';
  } catch {
    return '1.0.6';
  }
}

export function sanitizeExternalDownloadUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeReleaseEntry(raw: unknown): AppBinaryReleaseInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const version = typeof rec.version === 'string' ? rec.version.trim() : '';
  const url = sanitizeExternalDownloadUrl(rec.url);
  if (!version || !url) return null;
  const releaseNotes =
    typeof rec.release_notes === 'string' && rec.release_notes.trim()
      ? rec.release_notes.trim()
      : undefined;
  return {
    version,
    url,
    ...(releaseNotes ? { release_notes: releaseNotes } : {}),
  };
}

/**
 * Compares two dot-separated version strings (e.g. "1.0.6" vs "1.0.7").
 * Returns -1 when current < remote, 0 when equal, 1 when current > remote.
 */
export function compareSemverVersions(current: string, remote: string): -1 | 0 | 1 {
  const parseParts = (ver: string): number[] => {
    const cleaned = String(ver || '')
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('+')[0];
    if (!cleaned) return [0];
    return cleaned.split('.').map((seg) => {
      const n = Number.parseInt(seg.replace(/[^0-9]/g, ''), 10);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    });
  };

  const a = parseParts(current);
  const b = parseParts(remote);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av < bv) return -1;
    if (av > bv) return 1;
  }
  return 0;
}

export function isDeviceOnline(): boolean {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export async function fetchAppUpdateFeed(options?: {
  fetchImpl?: typeof fetch;
  feedUrl?: string;
  skipOfflineCheck?: boolean;
  timeoutMs?: number;
}): Promise<AppUpdateFeedResponse | null> {
  if (!options?.skipOfflineCheck && !isDeviceOnline()) {
    return null;
  }

  const fetchFn = options?.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!fetchFn) {
    return null;
  }

  const targetUrl = options?.feedUrl || APP_UPDATE_FEED_URL;
  const timeoutMs = options?.timeoutMs ?? 8000;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : undefined;

  try {
    const response = await fetchFn(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: { Accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const rawJson = (await response.json()) as Record<string, unknown>;
    return {
      apk: normalizeReleaseEntry(rawJson?.apk),
      exe: normalizeReleaseEntry(rawJson?.exe),
    };
  } catch (err) {
    logger.warn('[appUpdates] Failed to fetch GAS release metadata:', err);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function getInstalledAppVersion(options?: {
  platformOverride?: PlatformDetectionOverride;
  capacitorGetInfo?: () => Promise<{ version?: string; build?: string }>;
  electronGetAppVersion?: () => Promise<string>;
  packageVersion?: string;
}): Promise<{ version: string; platform: 'apk' | 'exe' | 'web' }> {
  const fallbackVersion = options?.packageVersion || getBundledPackageVersion();

  if (isCapacitorNativeApp(options?.platformOverride)) {
    try {
      const info = options?.capacitorGetInfo
        ? await options.capacitorGetInfo()
        : await CapacitorApp.getInfo();
      const ver = typeof info?.version === 'string' ? info.version.trim() : '';
      return {
        version: ver || fallbackVersion,
        platform: 'apk',
      };
    } catch (err) {
      logger.warn('[appUpdates] Capacitor App.getInfo() unavailable, using package version:', err);
      return {
        version: fallbackVersion,
        platform: 'apk',
      };
    }
  }

  if (isElectronDesktopApp(options?.platformOverride)) {
    try {
      const electronFn =
        options?.electronGetAppVersion ||
        (typeof window !== 'undefined' ? window.electronAPI?.getAppVersion : undefined);
      if (typeof electronFn === 'function') {
        const ver = await electronFn();
        if (typeof ver === 'string' && ver.trim()) {
          return {
            version: ver.trim(),
            platform: 'exe',
          };
        }
      }
    } catch (err) {
      logger.warn('[appUpdates] Electron getAppVersion() failed, using package version:', err);
    }
    return {
      version: fallbackVersion,
      platform: 'exe',
    };
  }

  return {
    version: fallbackVersion,
    platform: 'web',
  };
}

export async function checkForStandaloneAppUpdate(options?: {
  platformOverride?: PlatformDetectionOverride;
  isOnlineOverride?: boolean;
  fetchImpl?: typeof fetch;
  feedUrl?: string;
  capacitorGetInfo?: () => Promise<{ version?: string; build?: string }>;
  electronGetAppVersion?: () => Promise<string>;
  packageVersion?: string;
}): Promise<AppUpdateCheckResult> {
  if (!isStandaloneSmsApp(options?.platformOverride)) {
    return { checked: false, hasUpdate: false, platform: 'web' };
  }

  const online =
    typeof options?.isOnlineOverride === 'boolean'
      ? options.isOnlineOverride
      : isDeviceOnline();
  if (!online) {
    return { checked: false, offline: true, hasUpdate: false };
  }

  const [installed, feed] = await Promise.all([
    getInstalledAppVersion({
      platformOverride: options?.platformOverride,
      capacitorGetInfo: options?.capacitorGetInfo,
      electronGetAppVersion: options?.electronGetAppVersion,
      packageVersion: options?.packageVersion,
    }),
    fetchAppUpdateFeed({
      fetchImpl: options?.fetchImpl,
      feedUrl: options?.feedUrl,
      skipOfflineCheck: true,
    }),
  ]);

  if (!feed || installed.platform === 'web') {
    return {
      checked: false,
      hasUpdate: false,
      platform: installed.platform,
      currentVersion: installed.version,
    };
  }

  const channelInfo = installed.platform === 'apk' ? feed.apk : feed.exe;
  if (!channelInfo) {
    return {
      checked: true,
      hasUpdate: false,
      platform: installed.platform,
      currentVersion: installed.version,
    };
  }

  const hasUpdate = compareSemverVersions(installed.version, channelInfo.version) < 0;
  return {
    checked: true,
    hasUpdate,
    platform: installed.platform,
    currentVersion: installed.version,
    latestVersion: channelInfo.version,
    downloadUrl: channelInfo.url,
    releaseNotes: channelInfo.release_notes,
  };
}

export function openAppUpdateDownloadUrl(downloadUrl: string): void {
  const safeUrl = sanitizeExternalDownloadUrl(downloadUrl);
  if (!safeUrl || typeof window === 'undefined') return;
  try {
    window.open(safeUrl, '_blank', 'noopener,noreferrer');
  } catch (err) {
    logger.warn('[appUpdates] Failed to open update URL:', err);
  }
}
