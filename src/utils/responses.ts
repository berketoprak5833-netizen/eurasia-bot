import type {
  ButtonInteraction,
  ChatInputCommandInteraction,
  InteractionReplyOptions,
  ModalSubmitInteraction,
} from 'discord.js';

type EphemeralInteraction =
  | ButtonInteraction
  | ChatInputCommandInteraction
  | ModalSubmitInteraction;

export async function replyEphemeral(
  interaction: EphemeralInteraction,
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

export async function replyPublic(
  interaction: EphemeralInteraction,
  options: string | InteractionReplyOptions,
): Promise<void> {
  const payload: InteractionReplyOptions =
    typeof options === 'string' ? { content: options } : options;

  if (interaction.deferred || interaction.replied) {
    await interaction.followUp({ ...payload, ephemeral: false });
    return;
  }

  await interaction.reply({ ...payload, ephemeral: false });
}

export async function deferEphemeral(interaction: ChatInputCommandInteraction): Promise<void> {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ ephemeral: true });
  }
}

export async function deferPublic(interaction: ChatInputCommandInteraction): Promise<void> {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ ephemeral: false });
  }
}
