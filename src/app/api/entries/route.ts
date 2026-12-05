import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { ContentType } from "@/models/ContentType";
import { Entry } from "@/models/Entry";
import { entryInputSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const typeId = url.searchParams.get("type");
    const status = url.searchParams.get("status");
    const query = url.searchParams.get("q")?.trim();
    const filter: Record<string, unknown> = {};
    if (typeId && typeId !== "all") filter.typeId = typeId;
    if (status && status !== "all") filter.status = status;
    if (query) filter.title = { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    await connectToDatabase();
    return NextResponse.json(await Entry.find(filter).sort({ updatedAt: -1 }).lean());
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = entryInputSchema.parse(await request.json());
    await connectToDatabase();
    const type = await ContentType.findById(input.typeId);
    if (!type) return NextResponse.json({ error: "Choose an existing content type." }, { status: 400 });
    const entry = await Entry.create({
      ...input,
      _id: `entry-${randomUUID().slice(0, 12)}`,
      status: "draft",
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json(entry.toObject(), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
