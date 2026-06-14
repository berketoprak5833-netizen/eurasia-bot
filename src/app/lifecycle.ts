import type { Logger } from '../utils/logger.js';

export interface ManagedProcess {
  readonly name: string;
  start(): Promise<void>;
  stop(): Promise<void>;
}

const shutdownSignals: readonly NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];

export async function startProcesses(
  processes: readonly ManagedProcess[],
  logger: Logger,
): Promise<void> {
  for (const process of processes) {
    await process.start();
    logger.info({ process: process.name }, 'Managed process started');
  }
}

export function registerProcessLifecycle(
  processes: readonly ManagedProcess[],
  logger: Logger,
): void {
  for (const signal of shutdownSignals) {
    process.once(signal, () => {
      void stopProcesses(processes, logger, signal).catch((error: unknown) => {
        logger.error({ error, signal }, 'Shutdown failed');
        process.exitCode = 1;
      });
    });
  }
}

async function stopProcesses(
  processes: readonly ManagedProcess[],
  logger: Logger,
  signal: NodeJS.Signals,
): Promise<void> {
  logger.info({ signal }, 'Shutdown signal received');

  for (const process of [...processes].reverse()) {
    await process.stop();
    logger.info({ process: process.name }, 'Managed process stopped');
  }
}
