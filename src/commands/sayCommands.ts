import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import type { CommandDefinition } from '../types/command.js';
import { replyEphemeral } from '../utils/responses.js';

function parseEmbedColor(raw: string | null): number | undefined {
  if (!raw) {
    return undefined;
  }

  const normalized = raw.replace('#', '');
  const parsed = Number.parseInt(normalized, 16);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export const sayCommands: readonly CommandDefinition[] = [
  {
    category: 'messaging',
    data: new SlashCommandBuilder()
      .setName('say')
      .setDescription('Send a custom message through the bot.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('Target channel.')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName('message')
          .setDescription('Message content.')
          .setMaxLength(2000)
          .setRequired(true),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      const channel = interaction.options.getChannel('channel', true);
      const messageId = await context.services.say.sendMessage(
        context.client,
        channel.id,
        interaction.options.getString('message', true),
      );

      await replyEphemeral(interaction, `Message sent: ${messageId}`);
    },
  },
  {
    category: 'messaging',
    data: new SlashCommandBuilder()
      .setName('embed')
      .setDescription('Send a custom embed through the bot.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('Target channel.')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('title').setDescription('Embed title.').setMaxLength(256).setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName('description')
          .setDescription('Embed description.')
          .setMaxLength(4000)
          .setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName('color')
          .setDescription('Hex color, for example #2f80ed.')
          .setRequired(false),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      const channel = interaction.options.getChannel('channel', true);
      const messageId = await context.services.say.sendEmbed(context.client, channel.id, {
        color: parseEmbedColor(interaction.options.getString('color')),
        description: interaction.options.getString('description', true),
        title: interaction.options.getString('title', true),
      });

      await replyEphemeral(interaction, `Embed sent: ${messageId}`);
    },
  },
  {
    category: 'messaging',
    data: new SlashCommandBuilder()
      .setName('editmessage')
      .setDescription('Edit a bot message.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('Message channel.')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('message_id').setDescription('Message ID.').setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName('content')
          .setDescription('New message content.')
          .setMaxLength(2000)
          .setRequired(true),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      const channel = interaction.options.getChannel('channel', true);
      await context.services.say.editMessage(
        context.client,
        channel.id,
        interaction.options.getString('message_id', true),
        interaction.options.getString('content', true),
      );

      await replyEphemeral(interaction, 'Message edited.');
    },
  },
  {
    category: 'messaging',
    data: new SlashCommandBuilder()
      .setName('deletemessage')
      .setDescription('Delete a bot message.')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('Message channel.')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('message_id').setDescription('Message ID.').setRequired(true),
      ),
    requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
    requiredRole: 'COUNTRY_ADMIN',
    async execute(interaction, context) {
      const channel = interaction.options.getChannel('channel', true);
      await context.services.say.deleteMessage(
        context.client,
        channel.id,
        interaction.options.getString('message_id', true),
      );

      await replyEphemeral(interaction, 'Message deleted.');
    },
  },
];
