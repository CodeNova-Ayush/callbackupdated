import { headers } from 'next/headers';
import { auth as clerkAuth, currentUser } from '@clerk/nextjs/server';
import { auth as betterAuth } from '@/lib/auth';
import { db } from '@/lib/db';

export const require_user = async () => {
  // 1. Try Clerk authentication first if Clerk credentials exist
  const clerkPubKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '';
  const clerkSecret = process.env.CLERK_SECRET_KEY || '';
  if (clerkPubKey.startsWith('pk_') && clerkSecret.startsWith('sk_')) {
    try {
      const { userId } = await clerkAuth();
      if (userId) {
        let dbUser = await db.user.findUnique({ where: { id: userId } });
        if (!dbUser) {
          const clerkUser = await currentUser();
          const email =
            clerkUser?.emailAddresses?.[0]?.emailAddress || `${userId}@user.callback.ai`;
          const name =
            [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(' ') ||
            clerkUser?.username ||
            'Candidate';
          const image = clerkUser?.imageUrl || null;

          dbUser = await db.user.upsert({
            where: { id: userId },
            update: { name, email, image },
            create: {
              id: userId,
              name,
              email,
              image,
              role: 'candidate',
            },
          });
        }
        return dbUser;
      }
    } catch (err) {
      console.warn('Clerk auth verification error, trying alternative session:', err);
    }
  }

  // 2. Fall back to Better Auth session
  try {
    const session = await betterAuth.api.getSession({
      headers: await headers(),
    });
    if (session?.user?.id) {
      return db.user.findUnique({ where: { id: session.user.id } });
    }
  } catch (err) {
    // Ignore session errors
  }

  return null;
};
