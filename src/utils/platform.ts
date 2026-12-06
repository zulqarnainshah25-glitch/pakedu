import { Capacitor } from '@capacitor/core';
import { logger } from './logger';

export const PUBLIC_TOOLS_WEB_URL = 'https://pakedu.vercel.app/tools/lesson-planner';

export interface PlatformDetectionOverride {
  capacitorIsNativePlatform?: boolean;
  electronBuildEnv?: string;
  hasElectronApi?: boolean;
  userAgent?: string;
}

/**
 * Detects whether the app is executing inside Capacitor's native Android/iOS WebView container.
 */
export function isCapacitorNativeApp(override?: PlatformDetectionOverride): boolean {
  if (typeof override?.capacitorIsNativePlatform === 'boolean') {
    return override.capacitorIsNativePlatform;
  }
  try {
    if (typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform()) {
      return true;
    }
  } catch {
    // Ignore errors in non-DOM/SSR environments
  }
  try {
    const win =
      typeof window !== 'undefined'
        ? (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
        : null;
    if (typeof win?.Capacitor?.isNativePlatform === 'function') {
      return Boolean(win.Capacitor.isNativePlatform());
    }
  } catch {
    // Ignore errors
  }
  return false;
}

/**
 * Detects whether the app is running inside the Desktop Electron shell or packaged with ELECTRON_BUILD=true.
 */
export function isElectronDesktopApp(override?: PlatformDetectionOverride): boolean {
  let electronBuildFlag = '';
  if (typeof override?.electronBuildEnv === 'string') {
    electronBuildFlag = override.electronBuildEnv;
  } else {
    try {
      // Statically replaced by Vite `define` during build and readable in Node tests
      electronBuildFlag = process.env.ELECTRON_BUILD || '';
    } catch {
      electronBuildFlag = '';
    }
  }

  if (electronBuildFlag === 'true') {
    return true;
  }

  if (typeof override?.hasElectronApi === 'boolean') {
    if (override.hasElectronApi) return true;
  } else if (typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron)) {
    return true;
  }

  const ua =
    typeof override?.userAgent === 'string'
      ? override.userAgent
      : typeof navigator !== 'undefined'
      ? navigator.userAgent || ''
      : '';
  return /\bElectron\//i.test(ua);
}

/**
 * True when running inside the installed Android APK or Windows Electron EXE.
 * Standalone builds bypass the public marketing Landing Page and hide web AI/teacher tools from the main UI.
 */
export function isStandaloneSmsApp(override?: PlatformDetectionOverride): boolean {
  return isCapacitorNativeApp(override) || isElectronDesktopApp(override);
}

/**
 * Opens the full public Teacher & AI Tools portal on pakedu.vercel.app in the device browser.
 */
export function openPublicToolsInBrowser(url: string = PUBLIC_TOOLS_WEB_URL): void {
  if (typeof window === 'undefined') return;
  try {
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch (err) {
    logger.warn('[platform] Failed to open external public tools URL:', err);
  }
}
