import { EmbedBuilder } from 'discord.js';

export function buildNoticeEmbed(description, color = 0x5865F2) {
  return new EmbedBuilder()
    .setColor(color)
    .setDescription(String(description).slice(0, 4096))
    .setTimestamp();
}
