import { Events, REST, Routes, type SlashCommandBuilder } from 'discord.js';
import type { TicketClient } from '../client';
import { env } from '../config';
import { logger, ticketCooldown } from '../utils';

import * as setupTickets from '../commands/setupTickets';

export function registerEvents(client: TicketClient): void {
  // ─── Command Registration ────────────────────────────────
  // Load all commands into the client collection
  client.commands.set(setupTickets.data.name, {
    data: setupTickets.data as SlashCommandBuilder,
    execute: setupTickets.execute,
  });

  // ─── Ready Event ──────────────────────────────────────────
  client.once(Events.ClientReady, async (readyClient) => {
    logger.info(`Logged in as ${readyClient.user.tag}`);

    // Deploy slash commands globally
    // TODO: Switch to guild-specific deployment during development
    // for instant updates (global commands can take up to an hour to propagate)
    const rest = new REST().setToken(env.DISCORD_TOKEN);
    const commandData = client.commands.map((cmd) => cmd.data.toJSON());

    try {
      await rest.put(Routes.applicationCommands(env.CLIENT_ID), { body: commandData });
      logger.info(`Registered ${commandData.length} slash command(s)`);
    } catch (err) {
      logger.error('Failed to register slash commands', { error: String(err) });
    }

    // Sweep expired cooldowns every 5 minutes to prevent memory creep
    setInterval(() => {
      const swept = ticketCooldown.sweep();
      if (swept > 0) {
        logger.debug(`Swept ${swept} expired cooldown(s)`);
      }
    }, 5 * 60 * 1000);
  });

  // ─── Interaction Dispatch ─────────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      // Slash commands
      if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) {
          logger.warn('Received unknown command', { name: interaction.commandName });
          return;
        }
        await command.execute(interaction);
        return;
      }

      // Button interactions
      if (interaction.isButton()) {
        const handler = client.buttons.get(interaction.customId);
        if (!handler) {
          logger.debug('Unhandled button interaction', { customId: interaction.customId });
          return;
        }
        await handler(interaction);
        return;
      }

      // Modal submissions
      if (interaction.isModalSubmit()) {
        const handler = client.modals.get(interaction.customId);
        if (!handler) {
          logger.debug('Unhandled modal submission', { customId: interaction.customId });
          return;
        }
        await handler(interaction);
        return;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);

      // DiscordAPIError[10062]: Unknown interaction
      // This fires when the user double-clicks a button or the interaction
      // token expires (3s for initial response). Don't crash — just log it.
      if (errorMessage.includes('Unknown interaction')) {
        logger.debug('Interaction expired before we could respond (double-click or timeout)');
        return;
      }

      logger.error('Unhandled error in interaction handler', {
        error: errorMessage,
        interactionId: interaction.id,
        userId: interaction.user?.id,
      });

      // Best-effort reply — might also fail if the interaction is already dead
      try {
        if (interaction.isRepliable()) {
          const reply = { content: 'Something went wrong. Please try again.', ephemeral: true };
          if (interaction.deferred || interaction.replied) {
            await interaction.editReply(reply);
          } else {
            await interaction.reply(reply);
          }
        }
      } catch {
        // At this point we've done everything we can
      }
    }
  });
}
