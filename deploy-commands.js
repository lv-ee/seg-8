const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');

function getCommandFiles(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...getCommandFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }

  return files;
}

function loadCommands(commandsDir = path.join(__dirname, 'commands')) {
  const commandFiles = getCommandFiles(commandsDir);
  const commands = [];

  for (const filePath of commandFiles) {
    const command = require(filePath);
    if (command && command.data && typeof command.execute === 'function') {
      const relativePath = path.relative(commandsDir, filePath);
      const isInStaffFolder = relativePath
        .split(path.sep)
        .map((part) => part.toLowerCase())
        .includes('staff');

      commands.push({
        ...command,
        staffOnly: command.staffOnly ?? isInStaffFolder
      });
    } else {
      console.warn(`Skipping ${filePath}: missing "data" or "execute".`);
    }
  }

  return commands;
}

function loadCommandPayloads(commandsDir = path.join(__dirname, 'commands')) {
  return loadCommands(commandsDir).map((cmd) => cmd.data.toJSON());
}

async function deployCommands() {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.CLIENT_ID;
  const guildId = process.env.GUILD_ID;

  if (!token || !clientId) {
    throw new Error('Missing DISCORD_TOKEN or CLIENT_ID in environment variables.');
  }

  const payloads = loadCommandPayloads();
  const rest = new REST({ version: '10' }).setToken(token);

  if (guildId) {
    await rest.put(
      Routes.applicationGuildCommands(clientId, guildId),
      { body: payloads }
    );
    console.log(`Deployed ${payloads.length} guild slash command(s) to guild ${guildId}.`);
  } else {
    await rest.put(
      Routes.applicationCommands(clientId),
      { body: payloads }
    );
    console.log(`Deployed ${payloads.length} global slash command(s).`);
  }
}

module.exports = {
  getCommandFiles,
  loadCommands,
  loadCommandPayloads,
  deployCommands
};