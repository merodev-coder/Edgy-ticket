import {
  type ModalSubmitInteraction,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type CategoryChannel,
} from 'discord.js';
import { GuildConfig, Ticket } from '../../models';
import { FieldIds, ButtonIds, Colors, Limits, Defaults, ticketCooldown, logger } from '../../utils';

export async function handleTicketReasonSubmit(interaction: ModalSubmitInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId || !interaction.guild) return;

  await interaction.deferReply({ ephemeral: true });

  const reason = interaction.fields.getTextInputValue(FieldIds.TICKET_REASON_INPUT);

  const config = await GuildConfig.findOne({ guildId });
  if (!config) {
    await interaction.editReply({ content: 'Ticket system is not configured.' });
    return;
  }

  // ─── Atomic ticket counter ────────────────────────────────
  // findOneAndUpdate with $inc is atomic — two concurrent ticket creations
  // won't get the same number, even under load.
  const updatedConfig = await GuildConfig.findOneAndUpdate(
    { guildId },
    { $inc: { ticketCounter: 1 } },
    { new: true },
  );

  if (!updatedConfig) {
    await interaction.editReply({ content: 'Failed to assign ticket number.' });
    return;
  }

  const ticketNumber = updatedConfig.ticketCounter;
  const paddedNumber = String(ticketNumber).padStart(Limits.TICKET_NUMBER_PAD, '0');
  const channelName = `ticket-${paddedNumber}`;

  // ─── Resolve or create category ───────────────────────────
  let category: CategoryChannel | null = null;

  if (config.ticketCategoryId) {
    try {
      const fetched = await interaction.guild.channels.fetch(config.ticketCategoryId);
      if (fetched?.type === ChannelType.GuildCategory) {
        category = fetched;
      }
    } catch {
      // Category was deleted — we'll create a new one below
      logger.warn('Configured ticket category no longer exists, creating new one', {
        categoryId: config.ticketCategoryId,
      });
    }
  }

  if (!category) {
    category = await interaction.guild.channels.create({
      name: Defaults.TICKET_CATEGORY_NAME,
      type: ChannelType.GuildCategory,
    });
    config.ticketCategoryId = category.id;
    await config.save();
  }

  // ─── Create the ticket channel ────────────────────────────
  // Permission rationale:
  // - @everyone: Deny ViewChannel — ticket is private by default
  // - Staff role: Allow View + Send + History — all staff can see and respond
  // - Ticket creator: Allow View + Send + History — they need to participate
  // - Bot: Allow View + Send + Manage — bot needs to manage the channel lifecycle
  const ticketChannel = await interaction.guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: category.id,
    topic: `Ticket #${ticketNumber} | Created by ${interaction.user.tag}`,
    permissionOverwrites: [
      {
        id: interaction.guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: config.staffRoleId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      },
      {
        id: interaction.client.user!.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages,
        ],
      },
    ],
  });

  // ─── Create Mongo document ────────────────────────────────
  await Ticket.create({
    guildId,
    channelId: ticketChannel.id,
    creatorId: interaction.user.id,
    reason,
    ticketNumber,
    status: 'open',
  });

  // ─── Set cooldown AFTER successful creation ───────────────
  // Don't penalize users if the creation itself failed
  ticketCooldown.set(interaction.user.id, guildId);

  // ─── Post control embed in the new channel ────────────────
  const controlEmbed = new EmbedBuilder()
    .setColor(Colors.PRIMARY)
    .setTitle(`Ticket #${ticketNumber}`)
    .setDescription(reason)
    .addFields(
      { name: 'Created By', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Status', value: '🟢 Open', inline: true },
      { name: 'Claimed By', value: 'Unclaimed', inline: true },
    )
    .setFooter({ text: 'Use the buttons below to manage this ticket' })
    .setTimestamp();

  const controlRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(ButtonIds.CLAIM_TICKET)
      .setLabel('Claim')
      .setStyle(ButtonStyle.Success)
      .setEmoji('🙋'),
    new ButtonBuilder()
      .setCustomId(ButtonIds.LOCK_TICKET)
      .setLabel('Lock')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji('🔒'),
    new ButtonBuilder()
      .setCustomId(ButtonIds.CLOSE_TICKET)
      .setLabel('Close')
      .setStyle(ButtonStyle.Danger)
      .setEmoji('🗑️'),
  );

  await ticketChannel.send({
    content: `<@${interaction.user.id}>, your ticket has been created. Staff will be with you shortly.`,
    embeds: [controlEmbed],
    components: [controlRow],
  });

  await interaction.editReply({
    content: `✅ Your ticket has been created: <#${ticketChannel.id}>`,
  });
}
