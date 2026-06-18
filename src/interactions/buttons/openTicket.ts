import {
  type ButtonInteraction,
  ModalBuilder,
  ActionRowBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { ModalIds, FieldIds, Limits, ticketCooldown, logger } from '../../utils';
import { Ticket, GuildConfig } from '../../models';

export async function handleOpenTicket(interaction: ButtonInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) return;

  // ─── Pre-flight: Cooldown ──────────────────────────────────
  const remaining = ticketCooldown.remaining(interaction.user.id, guildId);
  if (remaining > 0) {
    const seconds = Math.ceil(remaining / 1000);
    await interaction.reply({
      content: `⏳ You're on cooldown. Try again in **${seconds}s**.`,
      ephemeral: true,
    });
    return;
  }

  // ─── Pre-flight: Max open tickets ─────────────────────────
  const openCount = await Ticket.countDocuments({
    guildId,
    creatorId: interaction.user.id,
    status: { $ne: 'closed' },
  });

  if (openCount >= Limits.MAX_OPEN_TICKETS_PER_USER) {
    await interaction.reply({
      content: `You already have **${openCount}** open ticket(s). Please close one before opening another.`,
      ephemeral: true,
    });
    return;
  }

  // ─── Pre-flight: Guild config exists ──────────────────────
  const config = await GuildConfig.findOne({ guildId });
  if (!config) {
    logger.error('Open ticket button clicked but no GuildConfig found', { guildId });
    await interaction.reply({
      content: 'Ticket system is not configured. Ask an admin to run `/setup-tickets`.',
      ephemeral: true,
    });
    return;
  }

  // ─── Show the modal ───────────────────────────────────────
  const modal = new ModalBuilder()
    .setCustomId(ModalIds.TICKET_REASON)
    .setTitle('Open a Ticket')
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId(FieldIds.TICKET_REASON_INPUT)
          .setLabel('What do you need help with?')
          .setStyle(TextInputStyle.Paragraph)
          .setPlaceholder('Describe your issue briefly...')
          .setRequired(true)
          .setMaxLength(1024)
          .setMinLength(10),
      ),
    );

  await interaction.showModal(modal);
}
