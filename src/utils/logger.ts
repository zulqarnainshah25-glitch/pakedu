/**
 * Lightweight environment-aware logger utility.
 * Suppresses non-error diagnostic logs in production builds (`import.meta.env.PROD`)
 * and production Node runtimes (`process.env.NODE_ENV === 'production'`),
 * while staying safe across browser (Vite), SSR/serverless (`api/*`), and Node `tsx` tests.
 */

export interface LoggerEnvCheck {
  prod?: boolean;
  nodeEnv?: string;
}

export interface AppLogger {
  log: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  debug: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

export function isProductionEnvironment(override?: LoggerEnvCheck): boolean {
  if (override) {
    if (typeof override.prod === 'boolean') return override.prod;
    if (typeof override.nodeEnv === 'string') return override.nodeEnv === 'production';
  }

  type MetaWithEnv = ImportMeta & { env?: { PROD?: boolean } };
  const envProd =
    typeof import.meta !== 'undefined'
      ? (import.meta as MetaWithEnv).env?.PROD
      : undefined;
  if (typeof envProd === 'boolean') {
    return envProd;
  }

  if (typeof process !== 'undefined' && process.env) {
    return process.env.NODE_ENV === 'production';
  }

  return false;
}

export function createLogger(isProdOrOverride: boolean | (() => boolean) = isProductionEnvironment): AppLogger {
  const isDisabled = (): boolean =>
    typeof isProdOrOverride === 'function' ? isProdOrOverride() : isProdOrOverride;

  return {
    log: (...args: unknown[]) => {
      if (!isDisabled()) {
        console.log(...args);
      }
    },
    warn: (...args: unknown[]) => {
      if (!isDisabled()) {
        console.warn(...args);
      }
    },
    info: (...args: unknown[]) => {
      if (!isDisabled()) {
        console.info(...args);
      }
    },
    debug: (...args: unknown[]) => {
      if (!isDisabled()) {
        console.debug(...args);
      }
    },
    error: (...args: unknown[]) => {
      console.error(...args);
    },
  };
}

export const logger: AppLogger = createLogger();
