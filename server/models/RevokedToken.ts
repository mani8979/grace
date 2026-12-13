import mongoose, { Schema, Document } from 'mongoose';

export interface IRevokedToken extends Document {
  jti: string;
  expiresAt: Date;
}

const RevokedTokenSchema = new Schema<IRevokedToken>(
  {
    jti: { type: String, required: true, unique: true, trim: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  {
    collection: 'RevokedTokens',
    timestamps: false,
  }
);

export const RevokedToken = mongoose.model<IRevokedToken>('RevokedToken', RevokedTokenSchema);
