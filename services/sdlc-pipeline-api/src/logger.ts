import pino from 'pino';

const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });

export function getLogger(module?: string) {
  return module ? logger.child({ module }) : logger;
}
