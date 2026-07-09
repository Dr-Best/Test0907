import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, AuthError, hashPassword } from "@/lib/auth";
import { userSchema } from "@/lib/validation";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = userSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const { name, email, roles, active, password } = parsed.data;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(email !== undefined ? { email: email.toLowerCase() } : {}),
          ...(active !== undefined ? { active } : {}),
          ...(password ? { passwordHash: await hashPassword(password) } : {}),
        },
      });

      if (roles !== undefined) {
        await tx.userRoleAssignment.deleteMany({ where: { userId: id } });
        await tx.userRoleAssignment.createMany({
          data: roles.map((role) => ({ userId: id, role })),
        });
      }
    });

    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, active: true, roles: true },
    });
    return NextResponse.json({ ...user, roles: user!.roles.map((r) => r.role) });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
