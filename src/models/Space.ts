import mongoose, { Schema } from "mongoose";
import type { SpaceRecord } from "@/lib/types";

const spaceSchema = new Schema<SpaceRecord>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    environments: { type: [String], default: ["master", "staging"] },
    locales: { type: [String], default: ["en-US", "fr-FR", "de-DE"] },
    defaultLocale: { type: String, default: "en-US" },
  },
  { timestamps: false, versionKey: false },
);

export const Space = mongoose.models.Space ?? mongoose.model("Space", spaceSchema);
