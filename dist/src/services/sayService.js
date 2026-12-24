import { EmbedBuilder } from 'discord.js';
import { isGuildTextChannel } from '../utils/discord.js';
export class SayService {
    async sendMessage(client, channelId, content) {
        const channel = await client.channels.fetch(channelId);
        if (!isGuildTextChannel(channel)) {
            throw new Error('Target channel is not a text channel.');
        }
        const message = await channel.send({ content });
        return message.id;
    }
    async sendEmbed(client, channelId, input) {
        const channel = await client.channels.fetch(channelId);
        if (!isGuildTextChannel(channel)) {
            throw new Error('Target channel is not a text channel.');
        }
        const embed = new EmbedBuilder()
            .setTitle(input.title)
            .setDescription(input.description)
            .setColor(input.color ?? 0x2f80ed)
            .setTimestamp();
        const message = await channel.send({ embeds: [embed] });
        return message.id;
    }
    async editMessage(client, channelId, messageId, content) {
        const channel = await client.channels.fetch(channelId);
        if (!isGuildTextChannel(channel)) {
            throw new Error('Target channel is not a text channel.');
        }
        const message = await channel.messages.fetch(messageId);
        await message.edit({ content });
    }
    async deleteMessage(client, channelId, messageId) {
        const channel = await client.channels.fetch(channelId);
        if (!isGuildTextChannel(channel)) {
            throw new Error('Target channel is not a text channel.');
        }
        const message = await channel.messages.fetch(messageId);
        await message.delete();
    }
}
//# sourceMappingURL=sayService.js.map