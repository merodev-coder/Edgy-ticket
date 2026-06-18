import { Schema, model, type Document, type Types } from 'mongoose';

export interface IGuildConfig extends Document {
  _id: Types.ObjectId;
  guildId: string;
  /** Channel ID where the setup embed was posted */
  setupChannelId: string;
  /** Message ID of the setup embed — so we can edit it later */
  setupMessageId: string;
  /** Role ID that counts as "staff" for ticket access */
  staffRoleId: string;
  /** Category under which ticket channels are created */
  ticketCategoryId: string | null;
  /** Channel where transcripts get posted */
  logChannelId: string | null;
  /** Running counter for ticket numbering per guild */
  ticketCounter: number;
  /**
   * If true, only the claimer can type once a ticket is claimed.
   * If false, all staff can still type. Creator can always type.
   */
  restrictToClaimer: boolean;
  /** Whether to delete the channel after close, or just archive it */
  deleteOnClose: boolean;
}

const guildConfigSchema = new Schema<IGuildConfig>(
  {
    guildId: { type: String, required: true, unique: true },
    setupChannelId: { type: String, required: true },
    setupMessageId: { type: String, required: true },
    staffRoleId: { type: String, required: true },
    ticketCategoryId: { type: String, default: null },
    logChannelId: { type: String, default: null },
    ticketCounter: { type: Number, default: 0 },
    restrictToClaimer: { type: Boolean, default: false },
    deleteOnClose: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);

export const GuildConfig = model<IGuildConfig>('GuildConfig', guildConfigSchema);
