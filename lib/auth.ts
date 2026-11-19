import bcrypt from "bcrypt";
import CredentialsProvider from "next-auth/providers/credentials";
import type { NextAuthOptions } from "next-auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { UserModel, userRoles } from "@/models";

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "School account",
      credentials: {
        identifier: { label: "ID pengguna atau email", type: "text" },
        password: { label: "Kata sandi", type: "password" },
        role: { label: "Peran", type: "text" },
      },
      async authorize(credentials) {
        const role = userRoles.find((item) => item === credentials?.role);
        const identifier = credentials?.identifier?.trim().toLowerCase();
        const password = credentials?.password;

        if (!role || !identifier || !password) {
          return null;
        }

        await connectToDatabase();

        const identifiers: Record<string, string>[] = [
          { email: identifier },
          { username: identifier },
        ];
        if (role === "Siswa") {
          identifiers.push({ nisn: identifier });
        } else if (role === "Guru") {
          identifiers.push({ nip: identifier });
        }

        const user = await UserModel.findOne({
          role,
          status: "Aktif",
          $or: identifiers,
        }).select("+passwordHash");

        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub && token.role) {
        session.user.id = token.sub;
        session.user.role = token.role;
      }
      return session;
    },
  },
};
