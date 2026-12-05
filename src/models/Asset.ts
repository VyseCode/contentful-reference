import mongoose, { Schema } from "mongoose";
import type { AssetRecord } from "@/lib/types";

const assetSchema = new Schema<AssetRecord>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    fileName: { type: String, required: true },
    mimeType: { type: String, default: "image/svg+xml" },
    dimensions: { type: String, default: "1200 × 800" },
    color: { type: String, default: "#dce8f3" },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false },
);

export const Asset = mongoose.models.Asset ?? mongoose.model("Asset", assetSchema);
