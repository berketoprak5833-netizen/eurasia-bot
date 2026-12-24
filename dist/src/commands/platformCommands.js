import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { describeUnknownError } from '../utils/errors.js';
import { deferPublic, replyPublic } from '../utils/responses.js';
export const platformCommands = [
    {
        category: 'platform',
        cooldownSeconds: 20,
        data: new SlashCommandBuilder()
            .setName('platform')
            .setDescription('Show platform health and setup diagnostics.')
            .addSubcommand((subcommand) => subcommand.setName('status').setDescription('Show live platform health.'))
            .addSubcommand((subcommand) => subcommand.setName('setupcheck').setDescription('Check this server setup.'))
            .addSubcommand((subcommand) => subcommand.setName('guide').setDescription('Show the recommended setup order.'))
            .addSubcommand((subcommand) => subcommand
            .setName('refresh')
            .setDescription('Refresh server profiles and member snapshots.')
            .addBooleanOption((option) => option
            .setName('network')
            .setDescription('Refresh every server the bot can see.')
            .setRequired(false))),
        requiredRole: 'GLOBAL_ADMIN',
        async execute(interaction, context) {
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'setupcheck') {
                const checks = await buildSetupChecks(context, interaction.guildId ?? undefined);
                const embed = new EmbedBuilder()
                    .setTitle('Platform setup check')
                    .setColor(statusColor(checks))
                    .setDescription(formatChecks(checks))
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            if (subcommand === 'guide') {
                const embed = new EmbedBuilder()
                    .setTitle('Recommended setup order')
                    .setColor(0x2f80ed)
                    .setDescription('Run these once per server unless noted.')
                    .addFields({
                    name: '1. Core network',
                    value: '`/management set`, `/countries set`, `/staffroles set`, then `/platform refresh`',
                }, {
                    name: '2. Channels',
                    value: '`/set logs category`, `/welcome set`, `/welcome goodbye`, `/ticket panel`',
                }, {
                    name: '3. Community systems',
                    value: '`/application panel`, `/qotd post`, `/ai enable`, `/roblox bind`',
                }, {
                    name: '4. Economy',
                    value: '`/economy source_set`, `/economy interval`, `/economy profile`, `/economy shop`',
                }, {
                    name: '5. Verify',
                    value: '`/platform setupcheck`, `/set logs show`, `/audit recent`, `/help`',
                })
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            if (subcommand === 'refresh') {
                await deferPublic(interaction);
                const refreshNetwork = interaction.options.getBoolean('network') ?? false;
                const guilds = refreshNetwork || !interaction.guild
                    ? [...context.client.guilds.cache.values()]
                    : [interaction.guild];
                let snapshots = 0;
                for (const guild of guilds) {
                    await context.services.analytics.registerGuild(guild, context.config.discord.mainGuildId);
                    await context.services.analytics.captureSnapshot(guild);
                    snapshots += 1;
                }
                await interaction.editReply(`Refreshed ${snapshots} server snapshot(s). Country lists and stats are now updated.`);
                return;
            }
            const checks = await buildRuntimeChecks(context);
            const memory = process.memoryUsage();
            const embed = new EmbedBuilder()
                .setTitle('Platform status')
                .setColor(statusColor(checks))
                .addFields({
                inline: false,
                name: 'Health',
                value: formatChecks(checks),
            }, {
                inline: true,
                name: 'Discord',
                value: [
                    `Guilds: ${context.client.guilds.cache.size}`,
                    `Members approx: ${context.client.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0)}`,
                    `WS ping: ${context.client.ws.ping >= 0 ? `${context.client.ws.ping}ms` : 'unknown'}`,
                ].join('\n'),
            }, {
                inline: true,
                name: 'AI',
                value: [
                    `Enabled: ${context.config.ai.enabled ? 'yes' : 'no'}`,
                    `Provider: ${context.config.ai.provider}`,
                    `Model: ${context.config.ai.model}`,
                    `Fallbacks: ${context.config.ai.fallbackModels.length > 0
                        ? context.config.ai.fallbackModels.join(', ')
                        : 'none'}`,
                    `Ready: ${context.services.ai.isReady() ? 'yes' : 'no'}`,
                ].join('\n'),
            }, {
                inline: true,
                name: 'Runtime',
                value: [
                    `Uptime: ${formatDuration(process.uptime())}`,
                    `Memory: ${formatBytes(memory.rss)}`,
                    `Node: ${process.version}`,
                    `Mode: ${context.config.env}`,
                ].join('\n'),
            })
                .setFooter({ text: 'Use /platform setupcheck inside a server for configuration checks.' })
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
];
async function buildRuntimeChecks(context) {
    const [database, redis] = await Promise.all([
        measureCheck('Database', async () => {
            await context.prisma.$queryRaw `SELECT 1`;
        }),
        measureCheck('Redis', async () => {
            await context.redis.ping();
        }),
    ]);
    const discordReady = context.client.isReady()
        ? {
            details: `Logged in as ${context.client.user.tag}.`,
            name: 'Discord client',
            status: 'PASS',
        }
        : {
            details: 'Discord client is not ready.',
            name: 'Discord client',
            status: 'FAIL',
        };
    const aiReady = context.config.ai.enabled
        ? context.services.ai.isReady()
            ? {
                details: `${context.config.ai.provider}/${context.config.ai.model} is configured.`,
                name: 'AI config',
                status: 'PASS',
            }
            : {
                details: 'AI is enabled but the provider API key is missing.',
                name: 'AI config',
                status: 'FAIL',
            }
        : {
            details: 'AI is disabled.',
            name: 'AI config',
            status: 'WARN',
        };
    return [database, redis, discordReady, aiReady];
}
async function buildSetupChecks(context, guildId) {
    const checks = [];
    const runtimeChecks = await buildRuntimeChecks(context);
    checks.push(...runtimeChecks);
    if (!guildId) {
        checks.push({
            details: 'Run this command inside a Discord server.',
            name: 'Current server',
            status: 'FAIL',
        });
        return checks;
    }
    const currentGuild = await context.client.guilds.fetch(guildId).catch(() => undefined);
    const mainGuildId = context.config.discord.mainGuildId;
    const countries = await context.services.analytics.listCountryServers();
    const currentProfile = countries.find((server) => server.guildId === guildId);
    const managementServers = await context.services.analytics.listManagementServers();
    const isManagement = managementServers.some((server) => server.guildId === guildId);
    const roleMappings = await context.services.roleSync.listRoleMappings(guildId);
    const welcomeConfig = await context.services.welcomes.getWelcomeConfig(guildId);
    const aiChannels = await context.services.ai.listChannels(guildId);
    const logConfig = await context.services.logChannels.getConfig(guildId);
    checks.push(currentGuild
        ? {
            details: `Bot can see ${currentGuild.name}.`,
            name: 'Current server',
            status: 'PASS',
        }
        : {
            details: 'Bot cannot fetch this server.',
            name: 'Current server',
            status: 'FAIL',
        });
    checks.push(mainGuildId
        ? context.client.guilds.cache.has(mainGuildId)
            ? {
                details: `Main server configured: ${mainGuildId}.`,
                name: 'Main server',
                status: 'PASS',
            }
            : {
                details: `MAIN_GUILD_ID is set to ${mainGuildId}, but the bot is not in that server.`,
                name: 'Main server',
                status: 'FAIL',
            }
        : {
            details: 'MAIN_GUILD_ID is missing.',
            name: 'Main server',
            status: 'WARN',
        });
    checks.push(currentProfile?.countryCode || currentProfile?.isMain || isManagement
        ? {
            details: currentProfile?.countryCode
                ? `Country profile: ${currentProfile.countryCode} - ${currentProfile.countryName ?? currentProfile.displayName}.`
                : isManagement
                    ? 'This server is marked as a management server.'
                    : 'This server is marked as the main server.',
            name: 'Server profile',
            status: 'PASS',
        }
        : {
            details: 'No country/main/management profile found. Use /countries set or /management set.',
            name: 'Server profile',
            status: 'WARN',
        });
    checks.push(logConfig
        ? {
            details: `${Object.keys(logConfig.channels).length} log channel(s) configured.`,
            name: 'Log channels',
            status: 'PASS',
        }
        : {
            details: 'No log category configured. Use /set logs category.',
            name: 'Log channels',
            status: 'WARN',
        });
    checks.push(roleMappings.length > 0
        ? {
            details: `${roleMappings.length} staff role mapping(s) configured.`,
            name: 'Staff roles',
            status: 'PASS',
        }
        : {
            details: 'No staff roles configured. Use /staffroles set.',
            name: 'Staff roles',
            status: 'WARN',
        });
    checks.push(welcomeConfig.welcomeChannelId && welcomeConfig.goodbyeChannelId
        ? {
            details: 'Welcome and goodbye channels are configured.',
            name: 'Welcome system',
            status: 'PASS',
        }
        : {
            details: 'Welcome or goodbye channel is missing. Use /welcome set and /welcome goodbye.',
            name: 'Welcome system',
            status: 'WARN',
        });
    checks.push(aiChannels.some((channel) => channel.enabled)
        ? {
            details: `${aiChannels.filter((channel) => channel.enabled).length} AI channel(s) enabled.`,
            name: 'AI channels',
            status: 'PASS',
        }
        : {
            details: 'No AI channels enabled. Use /ai enable.',
            name: 'AI channels',
            status: context.config.ai.enabled ? 'WARN' : 'PASS',
        });
    checks.push(context.config.discord.guildId
        ? {
            details: `Slash commands are registered only to guild ${context.config.discord.guildId}.`,
            name: 'Command scope',
            status: 'WARN',
        }
        : {
            details: 'Slash commands are registered globally.',
            name: 'Command scope',
            status: 'PASS',
        });
    return checks;
}
async function measureCheck(name, check) {
    const startedAt = Date.now();
    try {
        await check();
        return {
            details: `OK in ${Date.now() - startedAt}ms.`,
            name,
            status: 'PASS',
        };
    }
    catch (error) {
        const details = describeUnknownError(error);
        return {
            details: details.errorMessage ?? 'Check failed.',
            name,
            status: 'FAIL',
        };
    }
}
function formatChecks(checks) {
    return checks
        .map((check) => `**${check.status}** ${check.name}: ${check.details}`)
        .join('\n')
        .slice(0, 4000);
}
function statusColor(checks) {
    if (checks.some((check) => check.status === 'FAIL')) {
        return 0xeb5757;
    }
    if (checks.some((check) => check.status === 'WARN')) {
        return 0xf2c94c;
    }
    return 0x27ae60;
}
function formatBytes(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}
function formatDuration(secondsInput) {
    const seconds = Math.floor(secondsInput);
    const days = Math.floor(seconds / 86_400);
    const hours = Math.floor((seconds % 86_400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (days > 0) {
        return `${days}d ${hours}h`;
    }
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
}
//# sourceMappingURL=platformCommands.js.map