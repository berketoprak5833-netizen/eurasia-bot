import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
function parseEmbedColor(raw) {
    if (!raw) {
        return undefined;
    }
    const normalized = raw.replace('#', '');
    if (!/^[\da-f]{6}$/i.test(normalized)) {
        return undefined;
    }
    const parsed = Number.parseInt(normalized, 16);
    return Number.isFinite(parsed) ? parsed : undefined;
}
export const sayCommands = [
    {
        category: 'messaging',
        data: new SlashCommandBuilder()
            .setName('say')
            .setDescription('Send a custom message through the bot.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Target channel.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('message')
            .setDescription('Message content.')
            .setMaxLength(2000)
            .setRequired(true)),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            const channel = interaction.options.getChannel('channel', true);
            const messageId = await context.services.say.sendMessage(context.client, channel.id, interaction.options.getString('message', true));
            const guild = interaction.guild;
            if (guild) {
                await context.services.logChannels.sendLog(guild, 'messaging', {
                    color: 0x2f80ed,
                    description: `<@${interaction.user.id}> sent a bot message in <#${channel.id}>.`,
                    fields: [{ name: 'Message ID', value: messageId, inline: true }],
                    title: 'Bot message sent',
                });
            }
            await replyPublic(interaction, `Message sent in <#${channel.id}>: \`${messageId}\``);
        },
    },
    {
        category: 'messaging',
        data: new SlashCommandBuilder()
            .setName('embed')
            .setDescription('Send a custom embed through the bot.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Target channel.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option.setName('title').setDescription('Embed title.').setMaxLength(256).setRequired(true))
            .addStringOption((option) => option
            .setName('description')
            .setDescription('Embed description.')
            .setMaxLength(4000)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('color')
            .setDescription('Hex color, for example #2f80ed.')
            .setRequired(false)),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            const channel = interaction.options.getChannel('channel', true);
            const color = parseEmbedColor(interaction.options.getString('color'));
            if (interaction.options.getString('color') && color === undefined) {
                await replyEphemeral(interaction, 'Use a valid hex color like `#2f80ed`.');
                return;
            }
            const messageId = await context.services.say.sendEmbed(context.client, channel.id, {
                color,
                description: interaction.options.getString('description', true),
                title: interaction.options.getString('title', true),
            });
            const guild = interaction.guild;
            if (guild) {
                await context.services.logChannels.sendLog(guild, 'messaging', {
                    color: color ?? 0x2f80ed,
                    description: `<@${interaction.user.id}> sent a bot embed in <#${channel.id}>.`,
                    fields: [{ name: 'Message ID', value: messageId, inline: true }],
                    title: 'Bot embed sent',
                });
            }
            await replyPublic(interaction, `Embed sent in <#${channel.id}>: \`${messageId}\``);
        },
    },
    {
        category: 'messaging',
        data: new SlashCommandBuilder()
            .setName('editmessage')
            .setDescription('Edit a bot message.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Message channel.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option.setName('message_id').setDescription('Message ID.').setRequired(true))
            .addStringOption((option) => option
            .setName('content')
            .setDescription('New message content.')
            .setMaxLength(2000)
            .setRequired(true)),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            const channel = interaction.options.getChannel('channel', true);
            await context.services.say.editMessage(context.client, channel.id, interaction.options.getString('message_id', true), interaction.options.getString('content', true));
            const guild = interaction.guild;
            if (guild) {
                await context.services.logChannels.sendLog(guild, 'messaging', {
                    color: 0xf2c94c,
                    description: `<@${interaction.user.id}> edited a bot message in <#${channel.id}>.`,
                    fields: [
                        {
                            name: 'Message ID',
                            value: interaction.options.getString('message_id', true),
                            inline: true,
                        },
                    ],
                    title: 'Bot message edited',
                });
            }
            await replyPublic(interaction, 'Message edited.');
        },
    },
    {
        category: 'messaging',
        data: new SlashCommandBuilder()
            .setName('deletemessage')
            .setDescription('Delete a bot message.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Message channel.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option.setName('message_id').setDescription('Message ID.').setRequired(true)),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageMessages],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            const channel = interaction.options.getChannel('channel', true);
            await context.services.say.deleteMessage(context.client, channel.id, interaction.options.getString('message_id', true));
            const guild = interaction.guild;
            if (guild) {
                await context.services.logChannels.sendLog(guild, 'messaging', {
                    color: 0xeb5757,
                    description: `<@${interaction.user.id}> deleted a bot message in <#${channel.id}>.`,
                    fields: [
                        {
                            name: 'Message ID',
                            value: interaction.options.getString('message_id', true),
                            inline: true,
                        },
                    ],
                    title: 'Bot message deleted',
                });
            }
            await replyPublic(interaction, 'Message deleted.');
        },
    },
];
//# sourceMappingURL=sayCommands.js.map