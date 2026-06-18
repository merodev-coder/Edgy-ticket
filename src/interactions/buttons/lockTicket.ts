import { type ButtonInteraction, EmbedBuilder } from 'discord.js';
import { Ticket, GuildConfig } from '../../models';
import { Colors } from '../../utils';

export async function handleLockTicket(interaction: ButtonInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) return;

  await interaction.deferReply({ ephemeral: true });

  const config = await GuildConfig.findOne({ guildId });
  if (!config) {
    await interaction.editReply({ content: 'Guild config not found.' });
    return;
  }

  const member = interaction.member;
  if (!member || !('roles' in member)) return;
  const hasStaffRole = member.roles instanceof Array
    ? member.roles.includes(config.staffRoleId)
    : member.roles.cache.has(config.staffRoleId);

  if (!hasStaffRole) {
    await interaction.editReply({ content: 'Only staff can lock tickets.' });
    return;
  }

  const ticket = await Ticket.findOne({ channelId: interaction.channelId });
  if (!ticket) {
    await interaction.editReply({ content: 'No ticket found for this channel.' });
    return;
  }

  if (ticket.status === 'locked') {
    await interaction.editReply({ content: 'Ticket is already locked.' });
    return;
  }

  ticket.status = 'locked';
  await ticket.save();

  const channel = interaction.channel;
  if (!channel || !('permissionOverwrites' in channel)) return;

  // Deny SendMessages for the ticket creator — staff can still communicate
  // internally. This is intentional: lock is for pausing the user, not the staff.
  await channel.permissionOverwrites.edit(ticket.creatorId, {
    SendMessages: false,
  });

  const lockEmbed = new EmbedBuilder()
    .setColor(Colors.WARNING)
    .setDescription(`🔒 Ticket locked by <@${interaction.user.id}>`)
    .setTimestamp();

  await interaction.editReply({ content: 'Ticket locked.' });
  await channel.send({ embeds: [lockEmbed] });
}
