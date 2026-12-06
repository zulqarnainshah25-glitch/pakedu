export interface ElectronSaveFileResult {
  canceled: boolean;
  filePath?: string;
  error?: string;
}

export interface ElectronPrintResult {
  success: boolean;
  error?: string;
}

export interface ElectronAppUpdatePayload {
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
  releaseNotes?: string;
  showNativeDialog?: boolean;
}

export interface ElectronAppUpdateResult {
  action: 'update' | 'later' | 'error';
  opened: boolean;
  error?: string;
}

export interface ElectronAPI {
  isElectron: boolean;
  saveFile: (payload: {
    data: Uint8Array;
    fileName: string;
    mimeType?: string;
  }) => Promise<ElectronSaveFileResult>;
  printDocument: (options?: {
    silent?: boolean;
    printBackground?: boolean;
  }) => Promise<ElectronPrintResult>;
  getAppVersion?: () => Promise<string>;
  promptAppUpdate?: (
    payload: ElectronAppUpdatePayload
  ) => Promise<ElectronAppUpdateResult>;
  openExternalUrl?: (url: string) => Promise<boolean>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
