export const customIds = {
  applicationOpen(templateId: string): string {
    return `application:open:${templateId}`;
  },
  applicationSubmit(templateId: string): string {
    return `application:submit:${templateId}`;
  },
  ticketClaim: 'ticket:claim',
  ticketCloseOpen: 'ticket:close:open',
  ticketCloseSubmit: 'ticket:close:submit',
  ticketOpen: 'ticket:open',
  ticketSubmit: 'ticket:submit',
} as const;

export function parseApplicationTemplateId(customId: string, action: 'open' | 'submit'): string {
  const prefix = `application:${action}:`;

  if (!customId.startsWith(prefix)) {
    throw new Error(`Invalid application custom ID: ${customId}`);
  }

  return customId.slice(prefix.length);
}
