const shutdownSignals = ['SIGINT', 'SIGTERM'];
export async function startProcesses(processes, logger) {
    for (const process of processes) {
        await process.start();
        logger.info({ process: process.name }, 'Managed process started');
    }
}
export function registerProcessLifecycle(processes, logger) {
    for (const signal of shutdownSignals) {
        process.once(signal, () => {
            void stopProcesses(processes, logger, signal).catch((error) => {
                logger.error({ error, signal }, 'Shutdown failed');
                process.exitCode = 1;
            });
        });
    }
}
async function stopProcesses(processes, logger, signal) {
    logger.info({ signal }, 'Shutdown signal received');
    for (const process of [...processes].reverse()) {
        await process.stop();
        logger.info({ process: process.name }, 'Managed process stopped');
    }
}
//# sourceMappingURL=lifecycle.js.map