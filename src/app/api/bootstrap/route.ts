import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { Asset } from "@/models/Asset";
import { ContentType } from "@/models/ContentType";
import { Entry } from "@/models/Entry";
import { Release } from "@/models/Release";
import { Space } from "@/models/Space";

export async function GET() {
  try {
    await connectToDatabase();
    const [space, contentTypes, entries, assets, releases] = await Promise.all([
      Space.findOne().lean(),
      ContentType.find().sort({ name: 1 }).lean(),
      Entry.find().sort({ updatedAt: -1 }).lean(),
      Asset.find().sort({ createdAt: -1 }).lean(),
      Release.find().sort({ scheduledAt: 1 }).lean(),
    ]);
    return NextResponse.json({ space, contentTypes, entries, assets, releases });
  } catch (error) {
    return apiError(error, "Could not load the content workspace. Check the MongoDB connection.");
  }
}
