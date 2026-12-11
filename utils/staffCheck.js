const { MessageFlags } = require('discord.js');

const DENIAL_MESSAGES = [
  'Who are you??',
  "Stop that! You can't order me to do that!",
  'Like I said you have no access!',
  'Nice try—this command is strictly for staff.',
  'Access denied. Step away from the controls!'
];

function getStaffIds() {
  return (process.env.STAFF_USER_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

function isStaffUser(userId) {
  const staffIds = getStaffIds();
  return staffIds.includes(String(userId));
}

function getRandomDenialMessage() {
  const idx = Math.floor(Math.random() * DENIAL_MESSAGES.length);
  return DENIAL_MESSAGES[idx];
}

async function ensureStaff(interaction) {
  if (isStaffUser(interaction.user.id)) {
    return true;
  }

  const message = getRandomDenialMessage();
  const payload = { content: message, flags: MessageFlags.Ephemeral };

  if (interaction.deferred || interaction.replied) {
    await interaction.followUp(payload).catch(() => {});
  } else {
    await interaction.reply(payload).catch(() => {});
  }

  return false;
}

module.exports = {
  DENIAL_MESSAGES,
  getStaffIds,
  isStaffUser,
  getRandomDenialMessage,
  ensureStaff
};