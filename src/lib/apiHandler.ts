import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";

export function handleApiError(e: unknown) {
  if (e instanceof AppError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  console.error(e);
  return NextResponse.json({ error: "Unerwarteter Fehler" }, { status: 500 });
}
