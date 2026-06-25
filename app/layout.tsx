import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { prisma } from "../lib/db";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SaaSLedger — SaaS Spend & License Manager",
  description: "Open-source SaaS subscription spend and license rightsizing manager.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Query subscriptions and calculate total monthly spend
  let totalMonthlySpend = 0;
  try {
    const subscriptions = await prisma.subscription.findMany({
      select: {
        cost: true,
        billingInterval: true,
      },
    });

    subscriptions.forEach((sub) => {
      const monthlyCost = sub.billingInterval === "ANNUALLY" ? sub.cost / 12 : sub.cost;
      totalMonthlySpend += monthlyCost;
    });
  } catch (error) {
    console.error("Failed to fetch run rate in layout:", error);
  }

  const formatRunRate = (val: number) => {
    if (val >= 1000) {
      return `$${(val / 1000).toFixed(1)}K/MO`;
    }
    return `$${val.toFixed(0)}/MO`;
  };

  const runRateText = `RUN RATE: ${formatRunRate(totalMonthlySpend)}`;

  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <header style={headerStyle}>
          <div className="container" style={headerContainerStyle}>
            <div style={logoWrapperStyle}>
              <Link href="/" style={logoStyle}>
                <span style={logoDotStyle}></span>
                SaaSLedger
              </Link>
              <span style={badgeStyle}>OSS</span>
            </div>
            
            <nav style={navStyle}>
              <Link href="/" style={navLinkStyle}>Dashboard</Link>
              <Link href="/subscriptions" style={navLinkStyle}>Subscriptions</Link>
              <Link href="/renewals" style={navLinkStyle}>Renewals</Link>
              <Link href="/integrations" style={navLinkStyle}>Integrations</Link>
            </nav>
            
            <div style={metaStyle}>
              <span style={runrateStyle}>{runRateText}</span>
            </div>
          </div>
        </header>
        
        <main style={{ padding: "40px 0 80px 0" }}>
          {children}
        </main>
      </body>
    </html>
  );
}

// Inline styling matching minimalist UI rules (can also be done with CSS modules)
const headerStyle: React.CSSProperties = {
  borderBottom: "1px solid var(--border-color)",
  backgroundColor: "#FFFFFF",
  position: "sticky",
  top: 0,
  zIndex: 100,
};

const headerContainerStyle: React.CSSProperties = {
  height: "64px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
};

const logoWrapperStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
};

const logoStyle: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 700,
  color: "var(--text-primary)",
  letterSpacing: "-0.02em",
  display: "flex",
  alignItems: "center",
  gap: "6px",
};

const logoDotStyle: React.CSSProperties = {
  display: "inline-block",
  width: "6px",
  height: "6px",
  borderRadius: "50%",
  backgroundColor: "#346538", // Pale green dark text equivalent
};

const badgeStyle: React.CSSProperties = {
  fontSize: "9px",
  fontFamily: "var(--font-mono)",
  backgroundColor: "var(--pastel-gray-bg)",
  color: "var(--pastel-gray-text)",
  padding: "2px 6px",
  borderRadius: "4px",
  fontWeight: 600,
};

const navStyle: React.CSSProperties = {
  display: "flex",
  gap: "24px",
};

const navLinkStyle: React.CSSProperties = {
  fontSize: "13px",
  fontWeight: 500,
  color: "var(--text-secondary)",
  transition: "color 0.2s",
};

const metaStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
};

const runrateStyle: React.CSSProperties = {
  fontSize: "11px",
  fontFamily: "var(--font-mono)",
  fontWeight: 600,
  backgroundColor: "var(--pastel-green-bg)",
  color: "var(--pastel-green-text)",
  padding: "4px 8px",
  borderRadius: "4px",
};
