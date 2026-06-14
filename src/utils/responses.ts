import type { ChatInputCommandInteraction, InteractionReplyOptions } from 'discord.js';

export async function replyEphemeral(
  interaction: ChatInputCommandInteraction,
  options: string | InteractionReplyOptions,
): Promise<void> {
  const payload: InteractionReplyOptions =
    typeof options === 'string' ? { content: options } : options;

  if (interaction.deferred || interaction.replied) {
    await interaction.followUp({ ...payload, ephemeral: true });
    return;
  }

  await interaction.reply({ ...payload, ephemeral: true });
}

export async function deferEphemeral(interaction: ChatInputCommandInteraction): Promise<void> {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ ephemeral: true });
  }
}
