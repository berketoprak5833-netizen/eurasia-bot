export const customIds = {
    applicationOpen(templateId) {
        return `application:open:${templateId}`;
    },
    applicationSubmit(templateId) {
        return `application:submit:${templateId}`;
    },
    ticketClaim: 'ticket:claim',
    ticketCloseOpen: 'ticket:close:open',
    ticketCloseSubmit: 'ticket:close:submit',
    ticketOpen: 'ticket:open',
    ticketSubmit: 'ticket:submit',
};
export function parseApplicationTemplateId(customId, action) {
    const prefix = `application:${action}:`;
    if (!customId.startsWith(prefix)) {
        throw new Error(`Invalid application custom ID: ${customId}`);
    }
    return customId.slice(prefix.length);
}
//# sourceMappingURL=customIds.js.map