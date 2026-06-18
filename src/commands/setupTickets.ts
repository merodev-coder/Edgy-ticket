import {
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
} from 'discord.js';
import { GuildConfig } from '../models';
import { ButtonIds, Colors, logger } from '../utils';

export const data = new SlashCommandBuilder()
  .setName('setup-tickets')
  .setDescription('Set up the ticket system in this channel')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addRoleOption((opt) =>
    opt
      .setName('staff-role')
      .setDescription('Role that can manage tickets')
      .setRequired(true),
  )
  .addChannelOption((opt) =>
    opt
      .setName('log-channel')
      .setDescription('Channel for ticket transcripts')
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(false),
  )
  .addBooleanOption((opt) =>
    opt
      .setName('restrict-to-claimer')
      .setDescription('Only the claimer can respond once claimed (default: false)')
      .setRequired(false),
  )
  .addBooleanOption((opt) =>
    opt
      .setName('delete-on-close')
      .setDescription('Delete ticket channel on close instead of archiving (default: false)')
      .setRequired(false),
  ) as SlashCommandBuilder;

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) return;

  await interaction.deferReply({ ephemeral: true });

  const staffRole = interaction.options.getRole('staff-role', true);
  const logChannel = interaction.options.getChannel('log-channel');
  const restrictToClaimer = interaction.options.getBoolean('restrict-to-claimer') ?? false;
  const deleteOnClose = interaction.options.getBoolean('delete-on-close') ?? false;

  // ─── Build and send the panel embed ───────────────────────
  const panelEmbed = new EmbedBuilder()
    .setColor(Colors.PRIMARY)
    .setTitle('🎫 Support Tickets')
    .setDescription(
      'Need help? Click the button below to open a ticket.\n\n' +
      '**What to expect:**\n' +
      '• A private channel will be created for you\n' +
      '• A staff member will assist you shortly\n' +
      '• Please describe your issue clearly',
    )
    .setFooter({ text: 'One ticket at a time, please.' })
    .setTimestamp();

  const panelRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(ButtonIds.OPEN_TICKET)
      .setLabel('Open a Ticket')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('📩'),
  );

  // interaction.channel can be a PartialGroupDMChannel in the type union,
  // but we set DMPermission(false), so this is always a guild text channel
  const channel = interaction.channel;
  if (!channel || !('send' in channel)) return;

  const panelMessage = await channel.send({
    embeds: [panelEmbed],
    components: [panelRow],
  });

  // ─── Persist config (upsert) ──────────────────────────────
  // Using upsert so re-running the command updates the config
  // rather than creating duplicates
  await GuildConfig.findOneAndUpdate(
    { guildId },
    {
      guildId,
      setupChannelId: interaction.channelId,
      setupMessageId: panelMessage.id,
      staffRoleId: staffRole.id,
      logChannelId: logChannel?.id ?? null,
      restrictToClaimer,
      deleteOnClose,
    },
    { upsert: true, new: true },
  );

  logger.info('Ticket system configured', {
    guildId,
    staffRole: staffRole.name,
    logChannel: logChannel?.name ?? 'none',
  });

  await interaction.editReply({
    content: `✅ Ticket system set up! Panel posted in <#${interaction.channelId}>.`,
  });
}
