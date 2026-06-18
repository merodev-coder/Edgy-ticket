import { type ButtonInteraction, EmbedBuilder } from 'discord.js';
import { Ticket, GuildConfig } from '../../models';
import { Colors } from '../../utils';

export async function handleClaimTicket(interaction: ButtonInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) return;

  await interaction.deferReply({ ephemeral: true });

  const config = await GuildConfig.findOne({ guildId });
  if (!config) {
    await interaction.editReply({ content: 'Guild config not found.' });
    return;
  }

  // Only staff can claim
  const member = interaction.member;
  if (!member || !('roles' in member)) return;
  const hasStaffRole = member.roles instanceof Array
    ? member.roles.includes(config.staffRoleId)
    : member.roles.cache.has(config.staffRoleId);

  if (!hasStaffRole) {
    await interaction.editReply({ content: 'Only staff can claim tickets.' });
    return;
  }

  const ticket = await Ticket.findOne({ channelId: interaction.channelId });
  if (!ticket) {
    await interaction.editReply({ content: 'No ticket found for this channel.' });
    return;
  }

  if (ticket.claimerId) {
    await interaction.editReply({ content: `This ticket is already claimed by <@${ticket.claimerId}>.` });
    return;
  }

  // Persist the claim
  ticket.claimerId = interaction.user.id;
  await ticket.save();

  const channel = interaction.channel;
  if (!channel || !('setTopic' in channel)) return;

  // Update channel topic so it's visible at a glance
  await channel.setTopic(`Ticket #${ticket.ticketNumber} | Claimed by ${interaction.user.tag}`);

  // If restrictToClaimer is on, revoke SEND_MESSAGES from the staff role
  // and grant it only to the claimer. The ticket creator keeps their override
  // from channel creation.
  if (config.restrictToClaimer && 'permissionOverwrites' in channel) {
    await channel.permissionOverwrites.edit(config.staffRoleId, {
      SendMessages: false,
    });
    await channel.permissionOverwrites.edit(interaction.user.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
    });
  }

  // Update the control embed to reflect the claim
  const claimEmbed = new EmbedBuilder()
    .setColor(Colors.SUCCESS)
    .setDescription(`✅ Ticket claimed by <@${interaction.user.id}>`)
    .setTimestamp();

  await interaction.editReply({ content: 'You claimed this ticket.' });
  await channel.send({ embeds: [claimEmbed] });
}
