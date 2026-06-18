/**
 * Interaction Router — Registry Pattern
 *
 * Instead of a giant switch/case in interactionCreate, handlers register
 * themselves here. The router just does a Map lookup + dispatch.
 *
 * Why a registry and not dynamic file loading by customId?
 * Because custom IDs are explicit, finite, and known at boot time.
 * Dynamic loading adds complexity (file naming conventions, error-prone
 * glob patterns) for zero practical benefit in a ticket bot.
 */

import type { TicketClient } from '../client';
import { handleOpenTicket } from './buttons/openTicket';
import { handleClaimTicket } from './buttons/claimTicket';
import { handleLockTicket } from './buttons/lockTicket';
import { handleCloseTicket } from './buttons/closeTicket';
import { handleTicketReasonSubmit } from './modals/ticketReason';
import { ButtonIds, ModalIds } from '../utils';

export function registerInteractions(client: TicketClient): void {
  // ─── Buttons ────────────────────────────────────────────────
  client.buttons.set(ButtonIds.OPEN_TICKET, handleOpenTicket);
  client.buttons.set(ButtonIds.CLAIM_TICKET, handleClaimTicket);
  client.buttons.set(ButtonIds.LOCK_TICKET, handleLockTicket);
  client.buttons.set(ButtonIds.CLOSE_TICKET, handleCloseTicket);

  // ─── Modals ─────────────────────────────────────────────────
  client.modals.set(ModalIds.TICKET_REASON, handleTicketReasonSubmit);
}
