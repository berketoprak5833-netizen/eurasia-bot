import { REST, Routes } from 'discord.js';

import { commands } from '../src/commands/index.js';
import { loadEnvironment } from '../src/config/index.js';

const config = loadEnvironment();
const rest = new REST({ version: '10' }).setToken(config.discord.token);
const payload = commands.map((command) => command.data.toJSON());

const route = config.discord.guildId
  ? Routes.applicationGuildCommands(config.discord.clientId, config.discord.guildId)
  : Routes.applicationCommands(config.discord.clientId);

await rest.put(route, { body: payload });

console.log(
  `Registered ${payload.length} slash commands ${config.discord.guildId ? `for guild ${config.discord.guildId}` : 'globally'}.`,
);
