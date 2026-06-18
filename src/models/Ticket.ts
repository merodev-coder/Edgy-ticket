import { Schema, model, type Document, type Types } from 'mongoose';

export interface ITicket extends Document {
  _id: Types.ObjectId;
  guildId: string;
  channelId: string;
  creatorId: string;
  claimerId: string | null;
  reason: string;
  /** Sequential ticket number scoped to this guild (for channel naming) */
  ticketNumber: number;
  status: 'open' | 'locked' | 'closed';
  createdAt: Date;
  closedAt: Date | null;
}

const ticketSchema = new Schema<ITicket>(
  {
    guildId: { type: String, required: true, index: true },
    channelId: { type: String, required: true, unique: true },
    creatorId: { type: String, required: true, index: true },
    claimerId: { type: String, default: null },
    reason: { type: String, required: true, maxlength: 1024 },
    ticketNumber: { type: Number, required: true },
    status: {
      type: String,
      enum: ['open', 'locked', 'closed'],
      default: 'open',
      index: true,
    },
    closedAt: { type: Date, default: null },
  },
  {
    timestamps: true, // adds createdAt + updatedAt
  },
);

// Compound index for "find open tickets by user in guild" — the most common query
ticketSchema.index({ guildId: 1, creatorId: 1, status: 1 });

export const Ticket = model<ITicket>('Ticket', ticketSchema);
