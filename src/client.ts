import {
  Client,
  GatewayIntentBits,
  Collection,
  type ChatInputCommandInteraction,
  type ButtonInteraction,
  type ModalSubmitInteraction,
  type SlashCommandBuilder,
} from 'discord.js';

// ─── Type Definitions ───────────────────────────────────────────────

export interface SlashCommand {
  data: SlashCommandBuilder;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export type ButtonHandler = (interaction: ButtonInteraction) => Promise<void>;
export type ModalHandler = (interaction: ModalSubmitInteraction) => Promise<void>;

// ─── Extended Client ────────────────────────────────────────────────

export class TicketClient extends Client {
  /** Slash commands keyed by command name */
  readonly commands = new Collection<string, SlashCommand>();

  /** Button handlers keyed by customId */
  readonly buttons = new Collection<string, ButtonHandler>();

  /** Modal handlers keyed by customId */
  readonly modals = new Collection<string, ModalHandler>();

  constructor() {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        // MessageContent intent NOT needed — we only read messages via
        // channel.messages.fetch() for transcripts, which bypasses the intent gate.
        // If you add a message-content-dependent feature later, add it here.
      ],
    });
  }
}
