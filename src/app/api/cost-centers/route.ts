import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, requireUser, AuthError } from "@/lib/auth";
import { costCenterSchema } from "@/lib/validation";
import { ALLOWED_SCOPES_BY_PROJECT_TYPE, type ProjectType } from "@/lib/constants";

export async function GET(request: NextRequest) {
  try {
    await requireUser();
    const activeOnly = request.nextUrl.searchParams.get("activeOnly") === "true";
    const projectType = request.nextUrl.searchParams.get("projectType") as ProjectType | null;

    const scopeFilter =
      projectType && ALLOWED_SCOPES_BY_PROJECT_TYPE[projectType]
        ? { scope: { in: ALLOWED_SCOPES_BY_PROJECT_TYPE[projectType] } }
        : {};

    const costCenters = await prisma.costCenter.findMany({
      where: {
        ...(activeOnly ? { active: true } : {}),
        ...scopeFilter,
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    return NextResponse.json(costCenters);
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const body = await request.json().catch(() => null);
    const parsed = costCenterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const costCenter = await prisma.costCenter.create({ data: parsed.data });
    return NextResponse.json(costCenter, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
