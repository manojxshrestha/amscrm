import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { recordAudit } from "@/lib/audit/service";
import { getClientIp } from "@/lib/integrations/rate-limit";
import {
  checkLoginAllowed,
  clearLoginFailures,
  recordLoginFailure,
} from "@/lib/auth/login-rate-limit";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/** Thrown when IP/email login throttling trips; surfaces as error=CredentialsSignin&code=rate_limited. */
class RateLimitedError extends CredentialsSignin {
  code = "rate_limited";
}

declare module "next-auth" {
  interface User {
    id: string;
    email: string;
    name: string | null;
    permissions: string[];
    roles: string[];
    isActive: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string | null;
      permissions: string[];
      roles: string[];
      isActive: boolean;
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    email: string;
    name: string | null;
    permissions: string[];
    roles: string[];
    isActive: boolean;
  }
}

async function loadUserWithPermissions(email: string) {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      roles: {
        include: {
          role: {
            include: {
              permissions: { include: { permission: true } },
            },
          },
        },
      },
    },
  });
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const { email, password } = parsed.data;
        const ip = getClientIp(request.headers);

        const throttle = checkLoginAllowed(ip, email);
        if (!throttle.allowed) {
          logger.warn(
            { email, ip, blockedBy: throttle.blockedBy, retryAfterSeconds: throttle.retryAfterSeconds },
            "auth_login_rate_limited",
          );
          await recordAudit({
            email,
            action: "login.rate_limited",
            context: "credentials",
            ip,
            after: {
              blockedBy: throttle.blockedBy,
              retryAfterSeconds: throttle.retryAfterSeconds,
            },
          });
          throw new RateLimitedError();
        }

        const user = await loadUserWithPermissions(email);

        if (!user || !user.isActive) {
          recordLoginFailure(ip, email);
          logger.warn({ email }, "auth_login_failed");
          await recordAudit({
            email,
            action: "login.failure",
            context: "credentials",
            ip,
            after: { reason: user ? "inactive" : "not_found" },
          });
          return null;
        }

        const valid = await compare(password, user.passwordHash);
        if (!valid) {
          recordLoginFailure(ip, email);
          logger.warn({ email }, "auth_login_failed");
          await recordAudit({
            userId: user.id,
            email: user.email,
            action: "login.failure",
            context: "credentials",
            ip,
            after: { reason: "bad_password" },
          });
          return null;
        }

        clearLoginFailures(ip, email);

        const roles = user.roles.map((ur) => ur.role.name);
        const permissions = [
          ...new Set(
            user.roles.flatMap((ur) =>
              ur.role.permissions.map((rp) => rp.permission.code),
            ),
          ),
        ];

        logger.info({ userId: user.id, email: user.email, roles }, "auth_login_success");
        await recordAudit({
          userId: user.id,
          email: user.email,
          action: "login.success",
          context: "credentials",
          after: { roles },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          permissions,
          roles,
          isActive: user.isActive,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.permissions = user.permissions;
        token.roles = user.roles;
        token.isActive = user.isActive;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.email = token.email;
      session.user.name = token.name;
      session.user.permissions = token.permissions;
      session.user.roles = token.roles;
      session.user.isActive = token.isActive;
      return session;
    },
  },
  trustHost: true,
});
