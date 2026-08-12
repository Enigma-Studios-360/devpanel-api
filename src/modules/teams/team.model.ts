import { Schema, model, Types, type InferSchemaType, type HydratedDocument } from 'mongoose';

const teamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    owner: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    /**
     * Non-commercial tier — LATENT. The base is free (docs/10_DEMONETIZACION);
     * this field carries no price and is hidden in the UI. It exists so DevHub
     * Classroom can later attach institutional tiers without a schema change.
     */
    tier: { type: String, default: 'BASE' },
  },
  { timestamps: true },
);

teamSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => {
    const r = ret as Record<string, unknown>;
    r._id = (r._id as { toString(): string }).toString();
    return r;
  },
});

export type Team = InferSchemaType<typeof teamSchema>;
export type TeamDocument = HydratedDocument<Team>;

export const TeamModel = model('Team', teamSchema);
