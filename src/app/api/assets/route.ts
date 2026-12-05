import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { Asset } from "@/models/Asset";
import { assetInputSchema } from "@/lib/validation";

export async function GET() {
  try {
    await connectToDatabase();
    return NextResponse.json(await Asset.find().sort({ createdAt: -1 }).lean());
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = assetInputSchema.parse(await request.json());
    await connectToDatabase();
    const asset = await Asset.create({
      ...input,
      _id: `asset-${randomUUID().slice(0, 12)}`,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json(asset.toObject(), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
