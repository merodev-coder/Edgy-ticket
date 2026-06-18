/**
 * Central source of truth for all custom IDs, embed colors, and tunable limits.
 * If you find yourself typing a string literal that matches a Discord custom_id
 * or a hex color, it belongs here instead.
 */

// ─── Button Custom IDs ──────────────────────────────────────────────
export const ButtonIds = {
  OPEN_TICKET: 'btn_open_ticket',
  CLAIM_TICKET: 'btn_claim_ticket',
  LOCK_TICKET: 'btn_lock_ticket',
  CLOSE_TICKET: 'btn_close_ticket',
} as const;

// ─── Modal Custom IDs ───────────────────────────────────────────────
export const ModalIds = {
  TICKET_REASON: 'modal_ticket_reason',
} as const;

// ─── Modal Field IDs ────────────────────────────────────────────────
export const FieldIds = {
  TICKET_REASON_INPUT: 'field_ticket_reason',
} as const;

// ─── Embed Colors ───────────────────────────────────────────────────
// Using branded hex values so they look consistent across all embeds
export const Colors = {
  PRIMARY: 0x5865f2,    // Discord blurple — used for the setup embed
  SUCCESS: 0x57f287,    // Green — ticket created, claim success
  WARNING: 0xfee75c,    // Yellow — lock, cooldown notices
  DANGER: 0xed4245,     // Red — close confirmation, errors
  INFO: 0x5bc0eb,       // Light blue — transcript, DM notifications
} as const;

// ─── Limits ─────────────────────────────────────────────────────────
export const Limits = {
  /** Cooldown between ticket creations per user, in milliseconds */
  TICKET_COOLDOWN_MS: 60_000,

  /** Max messages to fetch for transcript generation */
  TRANSCRIPT_MESSAGE_LIMIT: 500,

  /** Max open tickets a single user can have across a guild */
  MAX_OPEN_TICKETS_PER_USER: 3,

  /** Ticket counter padding width — ticket-0001 vs ticket-1 */
  TICKET_NUMBER_PAD: 4,
} as const;

// ─── Category / Channel Defaults ────────────────────────────────────
export const Defaults = {
  TICKET_CATEGORY_NAME: 'Tickets',
  LOG_CHANNEL_NAME: 'ticket-logs',
} as const;
