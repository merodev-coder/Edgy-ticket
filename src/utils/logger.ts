/**
 * Structured console logger. Intentionally simple — no Winston, no Pino.
 * The idea is: when you outgrow this, swap the internals. The call sites
 * (logger.info, logger.error) don't change.
 *
 * TODO: Swap to Pino with pino-pretty for dev and JSON for prod when
 * log volume justifies the dependency.
 */

type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

function formatTimestamp(): string {
  return new Date().toISOString();
}

function log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const prefix = `[${formatTimestamp()}] [${level}]`;
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';

  switch (level) {
    case 'ERROR':
      console.error(`${prefix} ${message}${metaStr}`);
      break;
    case 'WARN':
      console.warn(`${prefix} ${message}${metaStr}`);
      break;
    case 'DEBUG':
      // Only emit debug logs when NODE_ENV isn't production
      if (process.env.NODE_ENV !== 'production') {
        console.debug(`${prefix} ${message}${metaStr}`);
      }
      break;
    default:
      console.log(`${prefix} ${message}${metaStr}`);
  }
}

export const logger = {
  debug: (msg: string, meta?: Record<string, unknown>) => log('DEBUG', msg, meta),
  info: (msg: string, meta?: Record<string, unknown>) => log('INFO', msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => log('WARN', msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => log('ERROR', msg, meta),
};
