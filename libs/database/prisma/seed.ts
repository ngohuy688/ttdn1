import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const seedUsers = [
    {
      provider: 'google',
      providerId: 'seed-admin-provider-001',
      email: 'admin@example.com',
      displayName: 'Admin Demo',
      avatarUrl: 'https://ui-avatars.com/api/?name=Admin+Demo',
      role: UserRole.ADMIN,
    },
    {
      provider: 'google',
      providerId: 'seed-user-provider-001',
      email: 'user@example.com',
      displayName: 'User Demo',
      avatarUrl: 'https://ui-avatars.com/api/?name=User+Demo',
      role: UserRole.USER,
    },
  ];

  for (const data of seedUsers) {
    await prisma.user.upsert({
      where: { email: data.email },
      update: {
        provider: data.provider,
        providerId: data.providerId,
        displayName: data.displayName,
        avatarUrl: data.avatarUrl,
      },
      create: data,
    });
  }

  console.log(`Seeded ${seedUsers.length} users successfully.`);
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
