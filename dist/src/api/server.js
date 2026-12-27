import { attachEab } from '../eab.js';
import { createServer } from 'node:http';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { attachDashboardRoutes } from '../dashboard/routes.js';
import { attachApiRoutes } from './routes.js';
export function createApiServer(dependencies) {
    const app = express();
    const server = createServer(app);
    app.disable('x-powered-by');
    app.use(helmet());
    app.use(cors({
        credentials: true,
        origin: dependencies.config.api.corsOrigin,
    }));
    app.use(cookieParser());
    app.use(express.json({ limit: '1mb' }));
    app.use(express.urlencoded({ extended: false }));
    attachEab(app, dependencies.client, dependencies.redis);
    if (dependencies.config.dashboard.enabled) {
        attachApiRoutes(app, dependencies);
        attachDashboardRoutes(app, dependencies);
    }
    return {
        app,
        name: 'api',
        async start() {
            await new Promise((resolve) => {
                server.listen(dependencies.config.api.port, '0.0.0.0', resolve);
            });
            dependencies.logger.info({ port: dependencies.config.api.port }, 'API and dashboard server started');
        },
        async stop() {
            await new Promise((resolve, reject) => {
                server.close((error) => {
                    if (error) {
                        reject(error);
                        return;
                    }
                    resolve();
                });
            });
        },
    };
}
