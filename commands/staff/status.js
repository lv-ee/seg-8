const os = require('os');
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ApplicationIntegrationType,
  InteractionContextType
} = require('discord.js');
const { pool } = require('../../db');

function formatUptime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return parts.join(' ') || '0s';
}

module.exports = {
  staffOnly: true,
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Shows bot latency, response speed, uptime, Neon DB ping, and system info')
    .setIntegrationTypes(
      ApplicationIntegrationType.UserInstall,
      ApplicationIntegrationType.GuildInstall
    )
    .setContexts(
      InteractionContextType.BotDM,
      InteractionContextType.PrivateChannel,
      InteractionContextType.Guild
    ),

  async execute(interaction) {
    const startTime = Date.now();
    await interaction.deferReply();

    const dbStart = Date.now();
    await pool.query('SELECT 1');
    const dbPingMs = Date.now() - dbStart;

    const roundTripMs = Date.now() - startTime;
    const wsPingMs = Math.round(interaction.client.ws.ping);
    const memoryMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const loadAvg = os.loadavg()[0].toFixed(2);
    const contextLabel = interaction.guild
      ? `Server (${interaction.guild.name})`
      : 'User / DM Context';

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`${interaction.client.user.username} — Bot Status`)
      .addFields(
        { name: 'Gateway Latency', value: wsPingMs >= 0 ? `${wsPingMs} ms` : 'Calculating...', inline: true },
        { name: 'Round-Trip Speed', value: `${roundTripMs} ms`, inline: true },
        { name: 'Neon DB Ping', value: `${dbPingMs} ms`, inline: true },
        { name: 'Uptime', value: formatUptime(interaction.client.uptime || process.uptime() * 1000), inline: true },
        { name: 'Memory (RSS)', value: `${memoryMb} MB`, inline: true },
        { name: 'CPU Load (1m)', value: `${loadAvg}`, inline: true },
        { name: 'Context', value: contextLabel, inline: true },
        { name: 'Runtime', value: `Node ${process.version}`, inline: true },
        { name: 'Host Platform', value: `${os.platform()} (${os.arch()})`, inline: true }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  }
};