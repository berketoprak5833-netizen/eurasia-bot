import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder, } from 'discord.js';
import { customIds } from '../utils/customIds.js';
import { isGuildTextChannel } from '../utils/discord.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
export const operationsCommands = [
    {
        category: 'tickets',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('ticket')
            .setDescription('Manage support tickets.')
            .addSubcommand((subcommand) => subcommand
            .setName('open')
            .setDescription('Open a support ticket.')
            .addStringOption((option) => option
            .setName('subject')
            .setDescription('Ticket subject.')
            .setMaxLength(160)
            .setRequired(true)))
            .addSubcommand((subcommand) => subcommand
            .setName('panel')
            .setDescription('Send a clickable ticket panel.')
            .addChannelOption((option) => option
            .setName('channel')
            .setDescription('Channel where the panel will be sent.')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
            .addStringOption((option) => option
            .setName('title')
            .setDescription('Panel title.')
            .setMaxLength(120)
            .setRequired(false))
            .addStringOption((option) => option
            .setName('description')
            .setDescription('Panel description.')
            .setMaxLength(1000)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand.setName('claim').setDescription('Claim the ticket in the current channel.'))
            .addSubcommand((subcommand) => subcommand
            .setName('list')
            .setDescription('List open tickets in this server.')
            .addIntegerOption((option) => option
            .setName('limit')
            .setDescription('Number of tickets to show.')
            .setMinValue(1)
            .setMaxValue(25)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand
            .setName('close')
            .setDescription('Close the ticket in the current channel.')
            .addStringOption((option) => option
            .setName('reason')
            .setDescription('Close reason.')
            .setMaxLength(500)
            .setRequired(true))),
        async execute(interaction, context) {
            const subcommand = interaction.options.getSubcommand();
            if (!interaction.guild) {
                await replyEphemeral(interaction, 'Tickets can only be managed inside a server.');
                return;
            }
            if (subcommand === 'open') {
                const result = await context.services.tickets.createTicket({
                    creatorDiscordId: interaction.user.id,
                    guild: interaction.guild,
                    subject: interaction.options.getString('subject', true),
                });
                await context.services.logChannels.sendLog(interaction.guild, 'tickets', {
                    color: result.created ? 0x27ae60 : 0xf2c94c,
                    description: result.created
                        ? `<@${interaction.user.id}> opened <#${result.channelId}>.`
                        : `<@${interaction.user.id}> tried to open a duplicate ticket.`,
                    fields: [
                        { name: 'Ticket', value: `<#${result.channelId}>`, inline: true },
                        { name: 'Ticket ID', value: result.ticketId, inline: true },
                    ],
                    title: result.created ? 'Ticket opened' : 'Duplicate ticket prevented',
                });
                await replyEphemeral(interaction, result.created
                    ? `Ticket opened: <#${result.channelId}>`
                    : `You already have an open ticket: <#${result.channelId}>`);
                return;
            }
            if (subcommand === 'panel') {
                const member = await interaction.guild.members.fetch(interaction.user.id);
                const canManageTickets = await context.services.roleSync.assertMemberRole(member, 'COUNTRY_ADMIN');
                if (!canManageTickets) {
                    await replyEphemeral(interaction, 'You need the country admin network role for this.');
                    return;
                }
                const selectedChannel = interaction.options.getChannel('channel', true);
                const channel = await interaction.guild.channels.fetch(selectedChannel.id);
                if (!isGuildTextChannel(channel)) {
                    await replyEphemeral(interaction, 'Choose a text or announcement channel.');
                    return;
                }
                const embed = new EmbedBuilder()
                    .setTitle(interaction.options.getString('title') ?? 'Need help?')
                    .setDescription(interaction.options.getString('description') ??
                    'Open a ticket and our staff team will help you as soon as possible.')
                    .setColor(0x2f80ed)
                    .setTimestamp();
                const row = new ActionRowBuilder().addComponents(new ButtonBuilder()
                    .setCustomId(customIds.ticketOpen)
                    .setLabel('Open Ticket')
                    .setStyle(ButtonStyle.Primary));
                const message = await channel.send({ embeds: [embed], components: [row] });
                await context.services.logChannels.sendLog(interaction.guild, 'tickets', {
                    color: 0x2f80ed,
                    description: `<@${interaction.user.id}> sent a ticket panel in <#${channel.id}>.`,
                    title: 'Ticket panel sent',
                });
                await replyEphemeral(interaction, `Ticket panel sent: ${message.url}`);
                return;
            }
            const member = await interaction.guild.members.fetch(interaction.user.id);
            const canManageTickets = await context.services.roleSync.assertMemberRole(member, 'HELPER');
            if (!canManageTickets) {
                await replyEphemeral(interaction, 'You need the helper network role to manage tickets.');
                return;
            }
            if (subcommand === 'claim') {
                await context.services.tickets.claimTicket({
                    channelId: interaction.channelId,
                    guildId: interaction.guild.id,
                    staffDiscordId: interaction.user.id,
                });
                await context.services.logChannels.sendLog(interaction.guild, 'tickets', {
                    color: 0x2f80ed,
                    description: `<@${interaction.user.id}> claimed <#${interaction.channelId}>.`,
                    title: 'Ticket claimed',
                });
                await replyEphemeral(interaction, 'Ticket claimed.');
                return;
            }
            if (subcommand === 'list') {
                const tickets = await context.services.tickets.listOpenTickets({
                    guildId: interaction.guild.id,
                    limit: interaction.options.getInteger('limit') ?? 10,
                });
                const embed = new EmbedBuilder()
                    .setTitle('Open tickets')
                    .setColor(tickets.length === 0 ? 0x27ae60 : 0x2f80ed)
                    .setDescription(tickets.length === 0
                    ? 'No open tickets in this server.'
                    : tickets
                        .map((ticket, index) => `**#${index + 1}** ${ticket.channelId ? `<#${ticket.channelId}>` : '`missing channel`'} - ${ticket.status}\nOpened by <@${ticket.creatorDiscordId}>${ticket.claimedByDiscordId
                        ? ` | Claimed by <@${ticket.claimedByDiscordId}>`
                        : ''}\n${ticket.subject}`)
                        .join('\n\n'))
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            const closeReason = interaction.options.getString('reason', true);
            await context.services.tickets.closeTicket({
                channelId: interaction.channelId,
                closedByDiscordId: interaction.user.id,
                guild: interaction.guild,
                reason: closeReason,
            });
            await context.services.logChannels.sendLog(interaction.guild, 'tickets', {
                color: 0xeb5757,
                description: `<@${interaction.user.id}> closed ticket channel \`${interaction.channelId}\`.`,
                fields: [{ name: 'Reason', value: closeReason }],
                title: 'Ticket closed',
            });
            await replyEphemeral(interaction, 'Ticket closed.');
        },
    },
    {
        category: 'verification',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('verify')
            .setDescription('Complete member verification.')
            .addSubcommand((subcommand) => subcommand
            .setName('start')
            .setDescription('Start a captcha verification challenge.')
            .addStringOption((option) => option
            .setName('country')
            .setDescription('Two-letter country code.')
            .setMaxLength(2)
            .setRequired(false)))
            .addSubcommand((subcommand) => subcommand
            .setName('answer')
            .setDescription('Answer a captcha verification challenge.')
            .addStringOption((option) => option.setName('attempt_id').setDescription('Attempt ID.').setRequired(true))
            .addStringOption((option) => option.setName('answer').setDescription('Captcha answer.').setRequired(true))),
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'Verification can only be used inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'start') {
                const countryCode = interaction.options.getString('country')?.toUpperCase();
                const challenge = await context.services.verification.createChallenge({
                    countryCode,
                    discordId: interaction.user.id,
                    guildId: interaction.guildId,
                });
                await replyEphemeral(interaction, `Verification challenge: ${challenge.challenge}\nAttempt ID: ${challenge.id}`);
                await context.services.logChannels.sendLog(interaction.guild, 'verification', {
                    color: 0x2f80ed,
                    description: `<@${interaction.user.id}> started verification.`,
                    fields: [
                        { name: 'Attempt ID', value: challenge.id, inline: true },
                        { name: 'Country', value: countryCode ?? 'not selected', inline: true },
                    ],
                    title: 'Verification started',
                });
                return;
            }
            const passed = await context.services.verification.verifyAnswer({
                answer: interaction.options.getString('answer', true),
                attemptId: interaction.options.getString('attempt_id', true),
                member: interaction.member,
            });
            await replyEphemeral(interaction, passed ? 'Verification passed.' : 'Verification failed.');
            await context.services.logChannels.sendLog(interaction.guild, 'verification', {
                color: passed ? 0x27ae60 : 0xeb5757,
                description: `<@${interaction.user.id}> ${passed ? 'passed' : 'failed'} verification.`,
                fields: [
                    {
                        name: 'Attempt ID',
                        value: interaction.options.getString('attempt_id', true),
                        inline: true,
                    },
                ],
                title: passed ? 'Verification passed' : 'Verification failed',
            });
        },
    },
    {
        category: 'roles',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('rolesync')
            .setDescription('Synchronize a staff role across mapped network servers.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
            .addUserOption((option) => option.setName('user').setDescription('Staff member to synchronize.').setRequired(true))
            .addStringOption((option) => option
            .setName('level')
            .setDescription('Role hierarchy level.')
            .setRequired(true)
            .addChoices({ name: 'Network Owner', value: 'NETWORK_OWNER' }, { name: 'Global Admin', value: 'GLOBAL_ADMIN' }, { name: 'Country Admin', value: 'COUNTRY_ADMIN' }, { name: 'Moderator', value: 'MODERATOR' }, { name: 'Helper', value: 'HELPER' })),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageRoles],
        requiredRole: 'GLOBAL_ADMIN',
        async execute(interaction, context) {
            const user = interaction.options.getUser('user', true);
            const synced = await context.services.roleSync.syncStaffRole({
                client: context.client,
                level: interaction.options.getString('level', true),
                sourceGuildId: interaction.guildId ?? 'unknown',
                userDiscordId: user.id,
            });
            const guild = interaction.guild;
            if (guild) {
                await context.services.logChannels.sendLog(guild, 'roles', {
                    color: 0x9b51e0,
                    description: `<@${interaction.user.id}> synchronized ${interaction.options.getString('level', true)} roles for <@${user.id}>.`,
                    fields: [{ name: 'Servers updated', value: String(synced), inline: true }],
                    title: 'Staff role sync completed',
                });
            }
            await replyPublic(interaction, `Role sync completed in ${synced} servers.`);
        },
    },
    {
        category: 'backups',
        cooldownSeconds: 60,
        data: new SlashCommandBuilder()
            .setName('backup')
            .setDescription('Create a server backup.')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addSubcommand((subcommand) => subcommand
            .setName('create')
            .setDescription('Back up channels, roles, permissions, emojis, and settings.')),
        requiredDiscordPermissions: [PermissionFlagsBits.Administrator],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            if (!interaction.guild) {
                await replyEphemeral(interaction, 'Backups can only be created inside a server.');
                return;
            }
            const backupId = await context.services.backups.createBackup({
                createdByDiscordId: interaction.user.id,
                guild: interaction.guild,
            });
            await context.services.logChannels.sendLog(interaction.guild, 'backups', {
                color: 0x27ae60,
                description: `<@${interaction.user.id}> created a server backup.`,
                fields: [{ name: 'Backup ID', value: backupId, inline: true }],
                title: 'Backup created',
            });
            await replyPublic(interaction, `Backup created: ${backupId}`);
        },
    },
];
//# sourceMappingURL=operationsCommands.js.map