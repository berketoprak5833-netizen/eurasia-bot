import { EmbedBuilder, type Client } from 'discord.js';

import { isGuildTextChannel } from '../utils/discord.js';

export class SayService {
  public async sendMessage(client: Client, channelId: string, content: string): Promise<string> {
    const channel = await client.channels.fetch(channelId);

    if (!isGuildTextChannel(channel)) {
      throw new Error('Target channel is not a text channel.');
    }

    const message = await channel.send({ content });
    return message.id;
  }

  public async sendEmbed(
    client: Client,
    channelId: string,
    input: {
      readonly color?: number | undefined;
      readonly description: string;
      readonly title: string;
    },
  ): Promise<string> {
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

  public async editMessage(
    client: Client,
    channelId: string,
    messageId: string,
    content: string,
  ): Promise<void> {
    const channel = await client.channels.fetch(channelId);

    if (!isGuildTextChannel(channel)) {
      throw new Error('Target channel is not a text channel.');
    }

    const message = await channel.messages.fetch(messageId);
    await message.edit({ content });
  }

  public async deleteMessage(client: Client, channelId: string, messageId: string): Promise<void> {
    const channel = await client.channels.fetch(channelId);

    if (!isGuildTextChannel(channel)) {
      throw new Error('Target channel is not a text channel.');
    }

    const message = await channel.messages.fetch(messageId);
    await message.delete();
  }
}
