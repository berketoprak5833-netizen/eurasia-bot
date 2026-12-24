export async function replyEphemeral(interaction, options) {
    const payload = typeof options === 'string' ? { content: options } : options;
    if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ ...payload, ephemeral: true });
        return;
    }
    await interaction.reply({ ...payload, ephemeral: true });
}
export async function replyPublic(interaction, options) {
    const payload = typeof options === 'string' ? { content: options } : options;
    if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ ...payload, ephemeral: false });
        return;
    }
    await interaction.reply({ ...payload, ephemeral: false });
}
export async function deferEphemeral(interaction) {
    if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply({ ephemeral: true });
    }
}
export async function deferPublic(interaction) {
    if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply({ ephemeral: false });
    }
}
//# sourceMappingURL=responses.js.map