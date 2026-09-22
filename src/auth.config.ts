import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe auth config for middleware (no Prisma/database imports).
 * Full config with Credentials provider lives in src/auth.ts.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  providers: [],
  trustHost: true,
  callbacks: {
    authorized({ auth }) {
      return !!auth?.user;
    },
  },
} satisfies NextAuthConfig;
