import { EmbedBuilder } from 'discord.js';

export function buildNoticeEmbed(description, color = 0x8B0000) {
  return new EmbedBuilder()
    .setColor(color)
    .setDescription(String(description).slice(0, 4096))
    .setTimestamp();
}
