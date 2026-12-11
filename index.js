require('dotenv').config(); // Must be line 1

const http = require('http');
const {
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  MessageFlags
} = require('discord.js');
const { pool } = require('./db');
const { loadCommands, deployCommands } = require('./deploy-commands');
const { ensureStaff } = require('./utils/staffCheck');

// Keep Render Web Service alive & pass port binding check
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Bot is running');
}).listen(PORT, '0.0.0.0', () => {
  console.log(`Health server listening on port ${PORT}`);
});

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.commands = new Collection();
for (const command of loadCommands()) {
  client.commands.set(command.data.name, command);
}

async function initDatabase() {
  const res = await pool.query('SELECT NOW()');
  console.log('Connected to Neon PostgreSQL at:', res.rows[0].now);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const command = interaction.client.commands.get(interaction.commandName);
  if (!command) return;

  if (command.staffOnly) {
    const allowed = await ensureStaff(interaction);
    if (!allowed) return;
  }

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(`Error executing /${interaction.commandName}:`, err);
    const payload = {
      content: 'Something went wrong while running that command.',
      flags: MessageFlags.Ephemeral
    };
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(payload).catch(() => {});
    } else {
      await interaction.reply(payload).catch(() => {});
    }
  }
});

(async () => {
  try {
    if (!process.env.DISCORD_TOKEN) {
      throw new Error('Missing DISCORD_TOKEN in environment variables.');
    }

    await initDatabase();
    await deployCommands();
    await client.login(process.env.DISCORD_TOKEN);
  } catch (err) {
    console.error('Startup failed:', err);
    process.exit(1);
  }
})();