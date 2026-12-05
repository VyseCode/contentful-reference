import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { Entry } from "@/models/Entry";
import { Release } from "@/models/Release";
import { releaseInputSchema } from "@/lib/validation";

export async function GET() {
  try {
    await connectToDatabase();
    return NextResponse.json(await Release.find().sort({ scheduledAt: 1 }).lean());
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = releaseInputSchema.parse(await request.json());
    await connectToDatabase();
    const entries = await Entry.find({ _id: { $in: input.entryIds } }).select("_id").lean();
    if (entries.length !== new Set(input.entryIds).size) {
      return NextResponse.json({ error: "One or more selected entries no longer exist." }, { status: 400 });
    }
    const release = await Release.create({
      ...input,
      _id: `release-${randomUUID().slice(0, 12)}`,
      status: "scheduled",
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json(release.toObject(), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
