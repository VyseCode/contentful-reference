import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function apiError(error: unknown, fallback = "The request could not be completed.") {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid request." }, { status: 400 });
  }
  console.error("[api]", error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

export function jsonNotFound(message = "The requested record was not found.") {
  return NextResponse.json({ error: message }, { status: 404 });
}
