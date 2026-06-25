import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { domain, appName, userEmail, key } = body;

    // 1. Simple security validation
    if (key !== "sl_secret_dev_key_2026") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!domain || !appName || !userEmail) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // 2. Check if the app exists in the Catalog
    const catalogApp = await prisma.app.findUnique({
      where: { name: appName },
    });

    if (!catalogApp) {
      // App is not in the approved catalog -> Shadow IT Discovery!
      const discovered = await prisma.discoveredApp.upsert({
        where: {
          domain_userEmail: {
            domain,
            userEmail,
          },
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
        },
      });

      return NextResponse.json({ 
        success: true, 
        discovered: true, 
        message: `Shadow IT discovered: ${appName}`,
        data: discovered 
      });
    } else {
      // App is registered in the catalog -> log it as an active SSO login to measure usage frequency
      const ssoLog = await prisma.ssoLog.upsert({
        where: {
          userEmail_appName_source: {
            userEmail,
            appName,
            source: "GOOGLE",
          },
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
        },
      });

      // Update the user's active status inside their Seat assignment if one exists
      // Find seat allocation for this app and user
      const userSeat = await prisma.seat.findFirst({
        where: {
          userEmail,
          subscription: {
            appId: catalogApp.id
          }
        }
      });

      if (userSeat) {
        await prisma.seat.update({
          where: { id: userSeat.id },
          data: {
            lastActiveAt: new Date(),
            usageStatus: "ACTIVE", // mark them active because we detected extension usage!
          }
        });
      }

      return NextResponse.json({ 
        success: true, 
        tracked: true, 
        message: `Recorded active SSO login for: ${appName}`,
        data: ssoLog 
      });
    }
  } catch (error: unknown) {
    console.error("Discover API Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
