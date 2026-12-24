import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder, } from 'discord.js';
import { economyIncomeSources, economyShopItems } from '../services/economyCatalog.js';
import { replyEphemeral, replyPublic } from '../utils/responses.js';
const sourceChoices = economyIncomeSources.map((source) => ({
    name: source.name,
    value: source.key,
}));
const shopChoices = economyShopItems.map((item) => ({
    name: item.name,
    value: item.key,
}));
export const economyCommands = [
    {
        category: 'economy',
        cooldownSeconds: 10,
        data: new SlashCommandBuilder()
            .setName('economy')
            .setDescription('Manage country economy, payouts, and military purchases.')
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
            .addSubcommand((subcommand) => subcommand
            .setName('profile')
            .setDescription('Show a country economy profile.')
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('sources')
            .setDescription('Show active income sources.')
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('source_set')
            .setDescription('Set an income source that exists in-game.')
            .addStringOption((option) => option
            .setName('source')
            .setDescription('Income source.')
            .setRequired(true)
            .addChoices(...sourceChoices))
            .addIntegerOption((option) => option
            .setName('level')
            .setDescription('Source level from 1 to 5.')
            .setMinValue(1)
            .setMaxValue(5)
            .setRequired(true))
            .addIntegerOption((option) => option
            .setName('base_payout')
            .setDescription('Optional custom base payout, capped at 50,000.')
            .setMinValue(1_000)
            .setMaxValue(50_000)
            .setRequired(false))
            .addNumberOption((option) => option
            .setName('multiplier')
            .setDescription('Optional balance multiplier from 0.25 to 2.')
            .setMinValue(0.25)
            .setMaxValue(2)
            .setRequired(false))
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('source_remove')
            .setDescription('Disable an income source.')
            .addStringOption((option) => option
            .setName('source')
            .setDescription('Income source.')
            .setRequired(true)
            .addChoices(...sourceChoices))
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('payout')
            .setDescription('Run a country payout if it is due.')
            .addBooleanOption((option) => option
            .setName('force')
            .setDescription('Force payout even if it is not due yet.')
            .setRequired(false))
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand.setName('shop').setDescription('Show the balanced military shop.'))
            .addSubcommand((subcommand) => subcommand
            .setName('leaderboard')
            .setDescription('Show the country economy leaderboard.')
            .addStringOption((option) => option
            .setName('sort')
            .setDescription('Leaderboard sort.')
            .setRequired(false)
            .addChoices({ name: 'Balance', value: 'balance' }, { name: 'Lifetime earned', value: 'earned' }, { name: 'Lifetime spent', value: 'spent' })))
            .addSubcommand((subcommand) => subcommand
            .setName('buy')
            .setDescription('Buy an upgrade for a country.')
            .addStringOption((option) => option
            .setName('item')
            .setDescription('Shop item.')
            .setRequired(true)
            .addChoices(...shopChoices))
            .addIntegerOption((option) => option
            .setName('quantity')
            .setDescription('How many to buy.')
            .setMinValue(1)
            .setMaxValue(10)
            .setRequired(false))
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('inventory')
            .setDescription('Show purchased military assets.')
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('interval')
            .setDescription('Set payout interval to 3 or 4 days.')
            .addIntegerOption((option) => option
            .setName('days')
            .setDescription('Payout interval.')
            .setRequired(true)
            .addChoices({ name: '3 days', value: 3 }, { name: '4 days', value: 4 }))
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('adjust')
            .setDescription('Add or remove country money manually.')
            .addIntegerOption((option) => option
            .setName('amount')
            .setDescription('Positive adds money, negative removes money.')
            .setMinValue(-1_000_000)
            .setMaxValue(1_000_000)
            .setRequired(true))
            .addStringOption((option) => option.setName('reason').setDescription('Reason.').setMaxLength(300).setRequired(true))
            .addStringOption(addCountryServerOption))
            .addSubcommand((subcommand) => subcommand
            .setName('transactions')
            .setDescription('Show recent economy transactions.')
            .addStringOption(addCountryServerOption)),
        requiredDiscordPermissions: [PermissionFlagsBits.ManageGuild],
        requiredRole: 'COUNTRY_ADMIN',
        async execute(interaction, context) {
            if (!interaction.inCachedGuild()) {
                await replyEphemeral(interaction, 'Economy commands can only be used inside a server.');
                return;
            }
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === 'shop') {
                const embed = new EmbedBuilder()
                    .setTitle('Country Economy Shop')
                    .setColor(0x27ae60)
                    .setDescription('Prices are balanced so strong military assets take multiple payouts.')
                    .addFields(economyShopItems.map((item) => ({
                    inline: false,
                    name: `${item.name} - ${formatMoney(item.price)}`,
                    value: `${item.category} | Max ${item.maxQuantity}\n${item.description}`,
                })))
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            if (subcommand === 'leaderboard') {
                const sort = (interaction.options.getString('sort') ?? 'balance');
                const [leaderboard, countries] = await Promise.all([
                    context.services.economy.getLeaderboard(sort, 10),
                    context.services.analytics.listCountryServers(),
                ]);
                const countryNames = new Map(countries.map((country) => [country.guildId, country.displayName]));
                const embed = new EmbedBuilder()
                    .setTitle(`Country Economy Leaderboard - ${formatSort(sort)}`)
                    .setColor(0x27ae60)
                    .setDescription(leaderboard.length === 0
                    ? 'No country economy accounts exist yet.'
                    : leaderboard
                        .map((entry, index) => {
                        const value = sort === 'earned'
                            ? entry.lifetimeEarned
                            : sort === 'spent'
                                ? entry.lifetimeSpent
                                : entry.balance;
                        return `**#${index + 1}** ${countryNames.get(entry.guildId) ?? entry.guildId}\n${formatMoney(value)} | Balance ${formatMoney(entry.balance)}${entry.nextPayoutAt ? ` | Next ${formatDiscordTime(entry.nextPayoutAt)}` : ''}`;
                    })
                        .join('\n'))
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            const target = await resolveEconomyTarget(interaction, context);
            if (!target) {
                return;
            }
            if (subcommand === 'profile') {
                const overview = await context.services.economy.getOverview(target.guildId);
                const embed = new EmbedBuilder()
                    .setTitle(`${target.name} economy`)
                    .setColor(0x2f80ed)
                    .addFields({ name: 'Balance', value: formatMoney(overview.account.balance), inline: true }, {
                    name: 'Next payout',
                    value: formatMoney(overview.nextPayoutAmount),
                    inline: true,
                }, {
                    name: 'Payout date',
                    value: overview.account.nextPayoutAt
                        ? formatDiscordTime(overview.account.nextPayoutAt)
                        : 'Not scheduled',
                    inline: true,
                }, {
                    name: 'Lifetime earned',
                    value: formatMoney(overview.account.lifetimeEarned),
                    inline: true,
                }, {
                    name: 'Lifetime spent',
                    value: formatMoney(overview.account.lifetimeSpent),
                    inline: true,
                }, {
                    name: 'Payout interval',
                    value: `${overview.account.payoutIntervalDays} days`,
                    inline: true,
                })
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            if (subcommand === 'sources') {
                const overview = await context.services.economy.getOverview(target.guildId);
                const embed = new EmbedBuilder()
                    .setTitle(`${target.name} income sources`)
                    .setColor(0xf2c94c)
                    .setDescription(overview.sources.length === 0
                    ? 'No income sources configured yet.'
                    : overview.sources
                        .map((source) => `${source.active ? 'ON' : 'OFF'} **${source.name}** L${source.level} - ${formatMoney(source.payout)} per payout`)
                        .join('\n'))
                    .setFooter({ text: `Total next payout: ${formatMoney(overview.nextPayoutAmount)}` })
                    .setTimestamp();
                await replyPublic(interaction, { embeds: [embed] });
                return;
            }
            if (subcommand === 'source_set') {
                const source = await context.services.economy.setIncomeSource({
                    actorDiscordId: interaction.user.id,
                    guildId: target.guildId,
                    level: interaction.options.getInteger('level', true),
                    sourceKey: interaction.options.getString('source', true),
                    ...(interaction.options.getInteger('base_payout')
                        ? { basePayout: interaction.options.getInteger('base_payout', true) }
                        : {}),
                    ...(interaction.options.getNumber('multiplier')
                        ? { multiplier: interaction.options.getNumber('multiplier', true) }
                        : {}),
                });
                await replyPublic(interaction, `Income source saved for **${target.name}**: ${source.name} L${source.level} = ${formatMoney(source.payout)} per payout.`);
                await context.services.logChannels.sendLog(interaction.guild, 'economy', {
                    color: 0x27ae60,
                    description: `<@${interaction.user.id}> saved **${source.name}** for **${target.name}**.`,
                    fields: [
                        { name: 'Level', value: String(source.level), inline: true },
                        { name: 'Payout', value: formatMoney(source.payout), inline: true },
                    ],
                    title: 'Economy source saved',
                });
                return;
            }
            if (subcommand === 'source_remove') {
                const removed = await context.services.economy.removeIncomeSource({
                    actorDiscordId: interaction.user.id,
                    guildId: target.guildId,
                    sourceKey: interaction.options.getString('source', true),
                });
                await replyPublic(interaction, removed
                    ? `Income source disabled for **${target.name}**.`
                    : 'That source was not active.');
                await context.services.logChannels.sendLog(interaction.guild, 'economy', {
                    color: removed ? 0xf2c94c : 0x828282,
                    description: removed
                        ? `<@${interaction.user.id}> disabled an income source for **${target.name}**.`
                        : `<@${interaction.user.id}> tried to disable an inactive income source for **${target.name}**.`,
                    fields: [
                        {
                            name: 'Source',
                            value: interaction.options.getString('source', true),
                            inline: true,
                        },
                    ],
                    title: removed ? 'Economy source disabled' : 'Economy source not active',
                });
                return;
            }
            if (subcommand === 'payout') {
                const force = interaction.options.getBoolean('force') ?? false;
                const allowed = !force ||
                    (await context.services.roleSync.assertMemberRole(interaction.member, 'GLOBAL_ADMIN'));
                if (!allowed) {
                    await replyEphemeral(interaction, 'Only global admins can force economy payouts.');
                    return;
                }
                const result = await context.services.economy.runPayout({
                    actorDiscordId: interaction.user.id,
                    force,
                    guildId: target.guildId,
                });
                await context.services.logChannels.sendLog(interaction.guild, 'economy', {
                    color: result.paid ? 0x27ae60 : 0xf2c94c,
                    description: result.paid
                        ? `**${target.name}** received ${formatMoney(result.amount)}.`
                        : `No payout was sent for **${target.name}**.`,
                    fields: [
                        { name: 'Balance after', value: formatMoney(result.balanceAfter), inline: true },
                        {
                            name: 'Next payout',
                            value: result.nextPayoutAt ? formatDiscordTime(result.nextPayoutAt) : 'not scheduled',
                            inline: true,
                        },
                    ],
                    title: result.paid ? 'Economy payout' : 'Economy payout skipped',
                });
                await replyPublic(interaction, result.paid
                    ? `**${target.name}** received ${formatMoney(result.amount)}. New balance: ${formatMoney(result.balanceAfter)}. Next payout: ${result.nextPayoutAt ? formatDiscordTime(result.nextPayoutAt) : 'not scheduled'}.`
                    : `No payout for **${target.name}**: ${result.reason ?? 'not due yet'} ${result.nextPayoutAt ? `Next payout ${formatDiscordTime(result.nextPayoutAt)}.` : ''}`);
                return;
            }
            if (subcommand === 'buy') {
                const quantity = interaction.options.getInteger('quantity') ?? 1;
                try {
                    const purchase = await context.services.economy.purchase({
                        actorDiscordId: interaction.user.id,
                        guildId: target.guildId,
                        itemKey: interaction.options.getString('item', true),
                        quantity,
                    });
                    await replyPublic(interaction, `**${target.name}** bought ${purchase.quantity}x **${purchase.itemName}** for ${formatMoney(purchase.totalCost)}. Balance left: ${formatMoney(purchase.balanceAfter)}.`);
                    await context.services.logChannels.sendLog(interaction.guild, 'economy', {
                        color: 0x2f80ed,
                        description: `**${target.name}** bought ${purchase.quantity}x **${purchase.itemName}**.`,
                        fields: [
                            { name: 'Cost', value: formatMoney(purchase.totalCost), inline: true },
                            { name: 'Balance after', value: formatMoney(purchase.balanceAfter), inline: true },
                            { name: 'Buyer', value: `<@${interaction.user.id}>`, inline: true },
                        ],
                        title: 'Economy purchase',
                    });
                }
                catch (error) {
                    await replyEphemeral(interaction, error instanceof Error ? error.message : 'Purchase failed.');
                }
                return;
            }
            if (subcommand === 'inventory') {
                const overview = await context.services.economy.getOverview(target.guildId);
                await replyPublic(interaction, overview.inventory.length === 0
                    ? `**${target.name}** has no purchased military assets yet.`
                    : `**${target.name} inventory**\n${overview.inventory
                        .map((item) => `- ${item.quantity}x ${item.itemName}`)
                        .join('\n')}`);
                return;
            }
            if (subcommand === 'interval') {
                const nextPayoutAt = await context.services.economy.setPayoutInterval({
                    actorDiscordId: interaction.user.id,
                    days: interaction.options.getInteger('days', true),
                    guildId: target.guildId,
                });
                await replyPublic(interaction, `Payout interval saved for **${target.name}**. Next payout: ${formatDiscordTime(nextPayoutAt)}.`);
                await context.services.logChannels.sendLog(interaction.guild, 'economy', {
                    color: 0x2f80ed,
                    description: `<@${interaction.user.id}> changed **${target.name}** payout interval.`,
                    fields: [
                        {
                            name: 'Interval',
                            value: `${interaction.options.getInteger('days', true)} days`,
                            inline: true,
                        },
                        { name: 'Next payout', value: formatDiscordTime(nextPayoutAt), inline: true },
                    ],
                    title: 'Economy interval updated',
                });
                return;
            }
            if (subcommand === 'adjust') {
                const allowed = await context.services.roleSync.assertMemberRole(interaction.member, 'GLOBAL_ADMIN');
                if (!allowed) {
                    await replyEphemeral(interaction, 'Only global admins can manually adjust economy money.');
                    return;
                }
                try {
                    const balanceAfter = await context.services.economy.adjustBalance({
                        actorDiscordId: interaction.user.id,
                        amount: interaction.options.getInteger('amount', true),
                        guildId: target.guildId,
                        reason: interaction.options.getString('reason', true),
                    });
                    await replyPublic(interaction, `Balance adjusted for **${target.name}**. New balance: ${formatMoney(balanceAfter)}.`);
                    await context.services.logChannels.sendLog(interaction.guild, 'economy', {
                        color: 0x9b51e0,
                        description: `<@${interaction.user.id}> adjusted **${target.name}** balance.`,
                        fields: [
                            {
                                name: 'Amount',
                                value: formatMoney(interaction.options.getInteger('amount', true)),
                                inline: true,
                            },
                            { name: 'Balance after', value: formatMoney(balanceAfter), inline: true },
                            { name: 'Reason', value: interaction.options.getString('reason', true) },
                        ],
                        title: 'Economy balance adjusted',
                    });
                }
                catch (error) {
                    await replyEphemeral(interaction, error instanceof Error ? error.message : 'Adjustment failed.');
                }
                return;
            }
            const transactions = await context.services.economy.listTransactions(target.guildId);
            const embed = new EmbedBuilder()
                .setTitle(`${target.name} transactions`)
                .setColor(transactions.length === 0 ? 0xf2c94c : 0x2f80ed)
                .setDescription(transactions.length === 0
                ? `No economy transactions for **${target.name}** yet.`
                : transactions
                    .map((transaction) => `**${transaction.type}** ${formatDiscordTime(transaction.createdAt)}\n${formatMoney(transaction.amount)} | Balance ${formatMoney(transaction.balanceAfter)}\n${transaction.reason}`)
                    .join('\n\n'))
                .setTimestamp();
            await replyPublic(interaction, { embeds: [embed] });
        },
    },
];
function addCountryServerOption(option) {
    return option
        .setName('country_server')
        .setDescription('Optional country server ID. Needed when using a management server.')
        .setRequired(false);
}
async function resolveEconomyTarget(interaction, context) {
    const requestedGuildId = interaction.options.getString('country_server');
    const targetGuildId = requestedGuildId ?? interaction.guildId;
    if (requestedGuildId && requestedGuildId !== interaction.guildId) {
        const currentIsManagement = (await context.services.analytics.isManagementServer(interaction.guildId)) ||
            context.config.discord.mainGuildId === interaction.guildId;
        if (!currentIsManagement) {
            await replyEphemeral(interaction, 'You can only target another country from a management server.');
            return undefined;
        }
    }
    const guild = await context.client.guilds.fetch(targetGuildId).catch(() => undefined);
    if (!guild) {
        await replyEphemeral(interaction, 'I am not in that country server, or the server ID is wrong.');
        return undefined;
    }
    const countries = await context.services.analytics.listCountryServers();
    const profile = countries.find((country) => country.guildId === targetGuildId);
    return {
        guildId: targetGuildId,
        name: profile?.displayName ?? guild.name,
    };
}
function formatMoney(amount) {
    return `${amount.toLocaleString('en-US')} credits`;
}
function formatSort(sort) {
    if (sort === 'earned') {
        return 'Lifetime Earned';
    }
    if (sort === 'spent') {
        return 'Lifetime Spent';
    }
    return 'Balance';
}
function formatDiscordTime(date) {
    return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}
//# sourceMappingURL=economyCommands.js.map