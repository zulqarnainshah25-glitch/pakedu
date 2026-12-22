/**
 * Simple logger for Vercel serverless functions (api/ folder only)
 * Avoids importing from src/ which isn't bundled in serverless functions
 */

export const logger = {
  log: (...args: unknown[]) => console.log(...args),
  warn: (...args: unknown[]) => console.warn(...args),
  info: (...args: unknown[]) => console.info(...args),
  debug: (...args: unknown[]) => console.debug(...args),
  error: (...args: unknown[]) => console.error(...args),
};