import { createIncidentId, describeUnknownError } from '../utils/errors.js';
export class EventRegistry {
    events = [];
    registerAll(events) {
        this.events.push(...events);
    }
    bind(client, context) {
        for (const event of this.events) {
            const handler = (...args) => {
                void Promise.resolve(event.execute(context, ...args)).catch((error) => {
                    const incidentId = createIncidentId('evt');
                    context.logger.error({
                        err: error,
                        ...describeUnknownError(error),
                        event: event.name,
                        incidentId,
                    }, 'Discord event handler failed');
                });
            };
            if (event.once) {
                client.once(event.name, handler);
            }
            else {
                client.on(event.name, handler);
            }
        }
    }
}
//# sourceMappingURL=eventRegistry.js.map