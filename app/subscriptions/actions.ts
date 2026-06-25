"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../../lib/db";

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch (error) {
    // Ignore static generation store missing error outside Next.js request context (e.g. CLI tests)
  }
}

// Helper to simulate names for mock seats
const MOCK_NAMES = [
  "John Reese", "Harold Finch", "Joss Carter", "Lionel Fusco", "Root", "Shaw", 
  "Arthur Claypool", "Zoe Morgan", "Nathan Ingram", "Grace Hendricks"
];

export async function createSubscriptionAction(formData: FormData) {
  const appId = formData.get("appId") as string;
  const departmentId = formData.get("departmentId") as string;
  const billingInterval = formData.get("billingInterval") as string; // "MONTHLY" | "ANNUALLY"
  const cost = parseFloat(formData.get("cost") as string);
  const totalSeats = parseInt(formData.get("totalSeats") as string, 10);
  const nextRenewalDateStr = formData.get("nextRenewalDate") as string;

  if (!appId || !departmentId || isNaN(cost) || isNaN(totalSeats) || !nextRenewalDateStr) {
    throw new Error("Missing or invalid form fields.");
  }

  const nextRenewalDate = new Date(nextRenewalDateStr);

  // 1. Create the subscription
  const subscription = await prisma.subscription.create({
    data: {
      appId,
      departmentId,
      billingInterval,
      cost,
      totalSeats,
      nextRenewalDate,
      autoRenew: formData.get("autoRenew") === "true",
    },
    include: {
      app: true,
    }
  });

  // 2. Generate some mock seat allocations so the database has user activity
  const seatsToCreate = Math.min(totalSeats, 5); // create up to 5 mock seats
  for (let i = 0; i < seatsToCreate; i++) {
    const mockName = MOCK_NAMES[i % MOCK_NAMES.length];
    const mockEmail = `${mockName.toLowerCase().replace(" ", ".")}@company.local`;
    
    // Determine random usage status
    const rand = Math.random();
    const usageStatus = rand > 0.7 ? "WARNING" : rand > 0.5 ? "INACTIVE" : "ACTIVE";
    const lastActiveDaysAgo = usageStatus === "ACTIVE" ? Math.floor(Math.random() * 5) : Math.floor(Math.random() * 60) + 20;

    await prisma.seat.create({
      data: {
        subscriptionId: subscription.id,
        userEmail: mockEmail,
        userName: mockName,
        role: "USER",
        usageStatus,
        lastActiveAt: new Date(Date.now() - lastActiveDaysAgo * 24 * 60 * 60 * 1000),
      },
    }).catch(() => {
      // Ignore unique constraint error in case email exists
    });
  }

  // 3. Log a mock SSO activation for okta
  await prisma.ssoLog.create({
    data: {
      userEmail: `${MOCK_NAMES[0].toLowerCase().replace(" ", ".")}@company.local`,
      appName: subscription.app.name,
      loginCount: 5,
      lastLoginAt: new Date(),
      source: "OKTA",
    },
  }).catch(() => {});

  safeRevalidate("/subscriptions");
  safeRevalidate("/");
}

export async function deleteSubscriptionAction(id: string) {
  if (!id) return;

  await prisma.subscription.delete({
    where: { id },
  });

  safeRevalidate("/subscriptions");
  safeRevalidate("/");
}

export async function deprovisionSeatAction(seatId: string) {
  if (!seatId) return;

  await prisma.seat.delete({
    where: { id: seatId },
  });

  safeRevalidate("/subscriptions");
  safeRevalidate("/");
}
