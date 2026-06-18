import {
  type ButtonInteraction,
  EmbedBuilder,
  AttachmentBuilder,
  type TextChannel,
} from 'discord.js';
import { Ticket, GuildConfig } from '../../models';
import { Colors, Limits, buildTranscript, logger } from '../../utils';

export async function handleCloseTicket(interaction: ButtonInteraction): Promise<void> {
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
    await interaction.editReply({ content: 'Only staff can close tickets.' });
    return;
  }

  const ticket = await Ticket.findOne({ channelId: interaction.channelId });
  if (!ticket) {
    await interaction.editReply({ content: 'No ticket found for this channel.' });
    return;
  }

  if (ticket.status === 'closed') {
    await interaction.editReply({ content: 'Ticket is already closed.' });
    return;
  }

  const channel = interaction.channel as TextChannel | null;
  if (!channel) return;

  // ─── Build transcript ─────────────────────────────────────
  await interaction.editReply({ content: '📝 Building transcript...' });

  // Fetch messages in batches — channel.messages.fetch caps at 100 per call
  let allMessages = await channel.messages.fetch({ limit: 100 });
  while (allMessages.size < Limits.TRANSCRIPT_MESSAGE_LIMIT) {
    const lastId = allMessages.lastKey();
    if (!lastId) break;
    const batch = await channel.messages.fetch({ limit: 100, before: lastId });
    if (batch.size === 0) break;
    allMessages = allMessages.concat(batch);
  }

  const html = buildTranscript(allMessages, channel.name, interaction.guild?.name ?? 'Unknown');
  const transcriptFile = new AttachmentBuilder(Buffer.from(html, 'utf-8'), {
    name: `transcript-${ticket.ticketNumber}.html`,
  });

  // ─── Post to logs channel ─────────────────────────────────
  if (config.logChannelId) {
    try {
      const logChannel = await interaction.guild?.channels.fetch(config.logChannelId) as TextChannel | null;
      if (logChannel) {
        const logEmbed = new EmbedBuilder()
          .setColor(Colors.INFO)
          .setTitle(`Ticket #${ticket.ticketNumber} Closed`)
          .addFields(
            { name: 'Created By', value: `<@${ticket.creatorId}>`, inline: true },
            { name: 'Claimed By', value: ticket.claimerId ? `<@${ticket.claimerId}>` : 'Unclaimed', inline: true },
            { name: 'Closed By', value: `<@${interaction.user.id}>`, inline: true },
            { name: 'Reason', value: ticket.reason },
          )
          .setTimestamp();

        await logChannel.send({ embeds: [logEmbed], files: [transcriptFile] });
      }
    } catch (err) {
      // Log channel might have been deleted — don't block the close flow
      logger.warn('Failed to post transcript to log channel', {
        logChannelId: config.logChannelId,
        error: String(err),
      });
    }
  }

  // ─── DM the ticket creator ────────────────────────────────
  try {
    const creator = await interaction.client.users.fetch(ticket.creatorId);
    const dmEmbed = new EmbedBuilder()
      .setColor(Colors.INFO)
      .setTitle('Your ticket has been closed')
      .setDescription(`Ticket #${ticket.ticketNumber} in **${interaction.guild?.name}** has been closed.`)
      .setTimestamp();

    // Re-create the attachment because Discord.js consumes the stream on first send
    const dmTranscript = new AttachmentBuilder(Buffer.from(html, 'utf-8'), {
      name: `transcript-${ticket.ticketNumber}.html`,
    });

    await creator.send({ embeds: [dmEmbed], files: [dmTranscript] });
  } catch {
    // User has DMs disabled, blocked the bot, or left all mutual servers.
    // This is expected and common — not an error worth logging at ERROR level.
    logger.debug('Could not DM ticket creator', { creatorId: ticket.creatorId });
  }

  // ─── Update ticket state ──────────────────────────────────
  ticket.status = 'closed';
  ticket.closedAt = new Date();
  await ticket.save();

  // ─── Archive or delete channel ────────────────────────────
  if (config.deleteOnClose) {
    // Small delay so the staff can see the "closing" message
    await interaction.editReply({ content: '✅ Ticket closed. Channel will be deleted in 5 seconds.' });
    setTimeout(async () => {
      try {
        await channel.delete(`Ticket #${ticket.ticketNumber} closed by ${interaction.user.tag}`);
      } catch (err) {
        logger.error('Failed to delete ticket channel', {
          channelId: channel.id,
          error: String(err),
        });
      }
    }, 5000);
  } else {
    // "Archive" by revoking everyone's send perms — channel becomes read-only
    await channel.permissionOverwrites.edit(interaction.guildId!, {
      SendMessages: false,
    });
    await channel.permissionOverwrites.edit(ticket.creatorId, {
      SendMessages: false,
    });

    const archiveEmbed = new EmbedBuilder()
      .setColor(Colors.DANGER)
      .setDescription(`🔒 Ticket closed by <@${interaction.user.id}>. This channel is now archived.`)
      .setTimestamp();

    await channel.send({ embeds: [archiveEmbed] });
    await interaction.editReply({ content: '✅ Ticket closed and archived.' });
  }
}
