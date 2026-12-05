import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { ContentType } from "@/models/ContentType";
import { contentTypeInputSchema } from "@/lib/validation";

export async function GET() {
  try {
    await connectToDatabase();
    return NextResponse.json(await ContentType.find().sort({ name: 1 }).lean());
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = contentTypeInputSchema.parse(await request.json());
    await connectToDatabase();
    const baseId = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "content-type";
    let id = baseId;
    if (await ContentType.exists({ _id: id })) id = `${baseId}-${randomUUID().slice(0, 6)}`;
    const contentType = await ContentType.create({ ...input, _id: id, updatedAt: new Date().toISOString() });
    return NextResponse.json(contentType.toObject(), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
