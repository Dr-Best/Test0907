import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, requireUser, AuthError, hashPassword } from "@/lib/auth";
import { userSchema } from "@/lib/validation";
import type { Role } from "@/lib/constants";

export async function GET(request: NextRequest) {
  try {
    await requireUser();
    const role = request.nextUrl.searchParams.get("role") as Role | null;

    const users = await prisma.user.findMany({
      where: {
        active: true,
        ...(role ? { roles: { some: { role } } } : {}),
      },
      select: { id: true, name: true, email: true, active: true, roles: true },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(
      users.map((u) => ({ ...u, roles: u.roles.map((r) => r.role) }))
    );
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const body = await request.json().catch(() => null);
    // Passwort ist beim Anlegen eines Nutzers Pflicht.
    const parsed = userSchema.required({ password: true }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const { name, email, roles, active, password } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      return NextResponse.json({ error: "E-Mail wird bereits verwendet" }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        active,
        passwordHash,
        roles: { create: roles.map((role) => ({ role })) },
      },
      select: { id: true, name: true, email: true, active: true, roles: true },
    });
    return NextResponse.json({ ...user, roles: user.roles.map((r) => r.role) }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
