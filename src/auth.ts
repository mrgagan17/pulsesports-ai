import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";
import { env } from "@/lib/env";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6)
});

const providers = [
  ...(env.googleClientId && env.googleClientSecret
    ? [
        Google({
          clientId: env.googleClientId,
          clientSecret: env.googleClientSecret
        })
      ]
    : []),
  ...(env.githubClientId && env.githubClientSecret
    ? [
        GitHub({
          clientId: env.githubClientId,
          clientSecret: env.githubClientSecret
        })
      ]
    : []),
  Credentials({
    name: "Email & Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" }
    },
    async authorize(rawCredentials) {
      const parsed = credentialsSchema.safeParse(rawCredentials);
      if (!parsed.success) return null;

      const dbUp = await isDatabaseAvailable();
      if (!dbUp) {
        // Offline demo fallback allowed in local development only
        if (
          process.env.NODE_ENV !== "production" &&
          parsed.data.email.toLowerCase() === "demo@sportsai.dev" &&
          parsed.data.password === "demo1234"
        ) {
          return {
            id: "demo-user-1",
            name: "Alex Mercer (Demo)",
            email: "demo@sportsai.dev"
          };
        }
        return null;
      }

      const user = await prisma.user.findUnique({
        where: { email: parsed.data.email.toLowerCase() }
      });

      if (!user?.passwordHash) return null;
      const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
      if (!valid) return null;

      return {
        id: user.id,
        name: user.name ?? user.email.split("@")[0],
        email: user.email,
        image: user.image
      };
    }
  })
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  secret: env.authSecret,
  pages: {
    signIn: "/login"
  },
  providers,
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.name = user.name;
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    }
  }
});
