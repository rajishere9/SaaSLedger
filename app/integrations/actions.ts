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

// Action 1: Upload SSO Log CSV
export async function uploadSsoCsvAction(formData: FormData) {
  const file = formData.get("csvFile") as File;
  if (!file || file.size === 0) {
    throw new Error("No file uploaded or file is empty.");
  }

  const text = await file.text();
  const lines = text.split("\n");
  
  // Header format: userEmail,appName,loginCount,lastLoginAt,source
  let parsedCount = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || i === 0) continue; // skip header or empty lines

    const parts = line.split(",");
    if (parts.length < 5) continue;

    const [userEmail, appName, loginCountStr, lastLoginAtStr, source] = parts.map(p => p.trim());
    const loginCount = parseInt(loginCountStr, 10);
    const lastLoginAt = new Date(lastLoginAtStr);

    if (!userEmail || !appName || isNaN(loginCount) || isNaN(lastLoginAt.getTime()) || !source) {
      continue;
    }

    // 1. Upsert SSO Log
    await prisma.ssoLog.upsert({
      where: {
        userEmail_appName_source: {
          userEmail,
          appName,
          source,
        }
      },
      update: {
        loginCount: { increment: loginCount },
        lastLoginAt,
      },
      create: {
        userEmail,
        appName,
        loginCount,
        lastLoginAt,
        source,
      }
    });

    // 2. Check if the app is registered in our catalog
    const catalogApp = await prisma.app.findUnique({
      where: { name: appName }
    });

    if (!catalogApp) {
      // If it's not in the catalog, this is a Shadow IT Discovery!
      const domain = appName.toLowerCase().replace(/[^a-z0-9]/g, "") + ".com";
      await prisma.discoveredApp.upsert({
        where: {
          domain_userEmail: {
            domain,
            userEmail,
          }
        },
        update: {
          visitCount: { increment: loginCount },
          lastSeenAt: new Date(),
        },
        create: {
          domain,
          appName,
          userEmail,
          visitCount: loginCount,
          lastSeenAt: new Date(),
          status: "UNTRACKED",
        }
      });
    }

    parsedCount++;
  }

  console.log(`Parsed and upserted ${parsedCount} SSO logs successfully.`);

  safeRevalidate("/integrations");
  safeRevalidate("/");
}

// Action 2: Simulate OAuth2 Login (Shadow IT Discovery Simulator)
export async function simulateOAuthLoginAction(formData: FormData) {
  const appName = formData.get("appName") as string;
  const domain = formData.get("domain") as string;
  const userEmail = formData.get("userEmail") as string;

  if (!appName || !domain || !userEmail) {
    throw new Error("Missing simulator fields.");
  }

  // Record discovery visit
  await prisma.discoveredApp.upsert({
    where: {
      domain_userEmail: {
        domain,
        userEmail,
      }
    },
    update: {
      visitCount: { increment: 1 },
      lastSeenAt: new Date(),
    },
    create: {
      domain,
      appName,
      userEmail,
      visitCount: 1,
      lastSeenAt: new Date(),
      status: "UNTRACKED",
    }
  });

  // Also log it as an SSO login
  await prisma.ssoLog.upsert({
    where: {
      userEmail_appName_source: {
        userEmail,
        appName,
        source: "GOOGLE",
      }
    },
    update: {
      loginCount: { increment: 1 },
      lastLoginAt: new Date(),
    },
    create: {
      userEmail,
      appName,
      loginCount: 1,
      lastLoginAt: new Date(),
      source: "GOOGLE",
    }
  });

  safeRevalidate("/integrations");
  safeRevalidate("/");
}

// Action 3: Approve Discovered Shadow IT App (adds it to main Catalog)
export async function approveDiscoveredAppAction(id: string) {
  const discovery = await prisma.discoveredApp.findUnique({
    where: { id }
  });

  if (!discovery) return;

  // 1. Add app to catalog
  await prisma.app.upsert({
    where: { name: discovery.appName },
    update: {},
    create: {
      name: discovery.appName,
      website: discovery.domain,
      category: "Utility",
      description: "Auto-approved shadow IT discovery.",
    }
  });

  // 2. Mark discovery as approved
  await prisma.discoveredApp.update({
    where: { id },
    data: { status: "APPROVED" }
  });

  safeRevalidate("/integrations");
  safeRevalidate("/");
}
