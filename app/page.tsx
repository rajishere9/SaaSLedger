import Link from "next/link";
import { prisma } from "../lib/db";
import { deprovisionSeatAction } from "./subscriptions/actions";

export const revalidate = 0; // Disable cache for real-time dashboard data

export default async function DashboardPage() {
  // Fetch database entries
  const subscriptions = await prisma.subscription.findMany({
    include: {
      app: true,
      department: true,
      seats: true,
    },
  });

  const departments = await prisma.department.findMany({
    include: {
      subscriptions: true,
    },
  });

  const discoveredApps = await prisma.discoveredApp.findMany({
    where: { status: "UNTRACKED" },
    orderBy: { visitCount: "desc" },
  });

  // 1. Calculations
  let totalMonthlySpend = 0;
  const activeContracts = subscriptions.length;
  let totalSeats = 0;

  subscriptions.forEach((sub) => {
    const monthlyCost = sub.billingInterval === "ANNUALLY" ? sub.cost / 12 : sub.cost;
    totalMonthlySpend += monthlyCost;
    totalSeats += sub.totalSeats;
  });

  // Get current timestamp once outside loop to ensure purity
  // eslint-disable-next-line react-hooks/purity
  const currentTimestamp = Date.now();

  // 2. Underutilized seats (Rightsizing)
  const inactiveSeatsRaw = await prisma.seat.findMany({
    where: {
      usageStatus: { in: ["INACTIVE", "WARNING"] },
    },
    include: {
      subscription: {
        include: { app: true, department: true },
      },
    },
    orderBy: {
      lastActiveAt: "asc",
    },
  });

  const rightsizingRecommendations = inactiveSeatsRaw.map((seat) => {
    const sub = seat.subscription;
    const perSeatCost = sub.totalSeats > 0 ? sub.cost / sub.totalSeats : 0;
    const monthlyPerSeatCost = sub.billingInterval === "ANNUALLY" ? perSeatCost / 12 : perSeatCost;

    return {
      id: seat.id,
      userName: seat.userName,
      userEmail: seat.userEmail,
      appName: sub.app.name,
      departmentName: sub.department.name,
      monthlyCost: monthlyPerSeatCost,
      usageStatus: seat.usageStatus,
      lastActiveDays: seat.lastActiveAt
        ? Math.floor((currentTimestamp - new Date(seat.lastActiveAt).getTime()) / (1000 * 60 * 60 * 24))
        : 99,
    };
  });

  const potentialMonthlySavings = rightsizingRecommendations.reduce((sum, rec) => sum + rec.monthlyCost, 0);

  // 3. Duplicate Apps detection (Same app, different departments)
  const appGroups: { [key: string]: typeof subscriptions } = {};
  subscriptions.forEach((sub) => {
    if (!appGroups[sub.app.name]) {
      appGroups[sub.app.name] = [];
    }
    appGroups[sub.app.name].push(sub);
  });

  const duplicateApps = Object.entries(appGroups)
    .filter(([, subs]) => subs.length > 1)
    .map(([appName, subs]) => {
      const totalCost = subs.reduce((sum, s) => {
        const monthlyCost = s.billingInterval === "ANNUALLY" ? s.cost / 12 : s.cost;
        return sum + monthlyCost;
      }, 0);
      return {
        name: appName,
        contractsCount: subs.length,
        departments: subs.map((s) => s.department.name),
        totalMonthlyCost: totalCost,
      };
    });

  // 4. Department stats (Budget vs. Actual)
  const departmentStats = departments.map((dept) => {
    let actualSpend = 0;
    dept.subscriptions.forEach((sub) => {
      const monthlyCost = sub.billingInterval === "ANNUALLY" ? sub.cost / 12 : sub.cost;
      actualSpend += monthlyCost;
    });
    return {
      name: dept.name,
      budgetLimit: dept.budgetLimit,
      actualSpend: actualSpend,
    };
  });

  // Format currency helpers
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="container" style={dashboardContainerStyle}>
      {/* 1. Header Section */}
      <div style={heroHeaderStyle}>
        <div>
          <h1 style={titleStyle}>Spend & License Dashboard</h1>
          <p style={subtitleStyle}>
            Unified views of active SaaS contracts, rightsizing savings, and shadow IT logs.
          </p>
        </div>
        <div style={actionRowStyle}>
          <Link href="/subscriptions" className="btn-primary">
            + Add Subscription
          </Link>
        </div>
      </div>

      {/* 2. Bento Metrics Grid */}
      <div style={metricsGridStyle}>
        <div className="card" style={metricCardStyle}>
          <span style={cardEyebrowStyle}>MONTHLY RUN RATE</span>
          <h2 style={metricValueStyle}>{formatCurrency(totalMonthlySpend)}</h2>
          <p style={cardSubtextStyle}>
            Annualized: {formatCurrency(totalMonthlySpend * 12)}
          </p>
        </div>
        
        <div className="card" style={metricCardStyle}>
          <span style={cardEyebrowStyle}>ACTIVE CONTRACTS</span>
          <h2 style={metricValueStyle}>{activeContracts}</h2>
          <p style={cardSubtextStyle}>
            Across {departments.length} departments
          </p>
        </div>

        <div className="card" style={metricCardStyle}>
          <span style={cardEyebrowStyle}>TOTAL ASSIGNED SEATS</span>
          <h2 style={metricValueStyle}>{totalSeats}</h2>
          <p style={cardSubtextStyle}>
            Allocated licenses
          </p>
        </div>

        <div className="card" style={savingsCardStyle}>
          <span style={cardEyebrowStyle}>RIGHTSIZING POTENTIAL</span>
          <h2 style={savingsValueStyle}>{formatCurrency(potentialMonthlySavings)}</h2>
          <p style={cardSubtextStyle}>
            From {rightsizingRecommendations.length} inactive licenses
          </p>
        </div>
      </div>

      {/* 3. Mid Section (SVG Chart & Duplicate App Alerts) */}
      <div style={midSectionStyle}>
        {/* Budget vs Actual SVG Chart */}
        <div className="card" style={{ flex: 2 }}>
          <h3 className="card-title">Department Budget vs. Spend</h3>
          <p className="card-subtitle">Monthly allocations vs. computed actual cost run-rates</p>
          
          <div style={chartWrapperStyle}>
            {departmentStats.map((dept) => {
              const maxVal = Math.max(...departmentStats.map(d => Math.max(d.budgetLimit, d.actualSpend)));
              const budgetPercent = (dept.budgetLimit / maxVal) * 100;
              const actualPercent = (dept.actualSpend / maxVal) * 100;
              const isOverBudget = dept.actualSpend > dept.budgetLimit;

              return (
                <div key={dept.name} style={chartRowStyle}>
                  <div style={chartLabelStyle}>
                    <span style={{ fontWeight: 600 }}>{dept.name}</span>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
                      {formatCurrency(dept.actualSpend)} of {formatCurrency(dept.budgetLimit)}
                    </span>
                  </div>
                  
                  {/* Custom SVG horizontal bars */}
                  <div style={barContainerStyle}>
                    {/* Budget Line */}
                    <div 
                      style={{ 
                        ...budgetBarStyle, 
                        width: `${budgetPercent}%`,
                      }}
                      title={`Budget: ${formatCurrency(dept.budgetLimit)}`}
                    />
                    {/* Actual Spend */}
                    <div 
                      style={{ 
                        ...actualBarStyle, 
                        width: `${actualPercent}%`,
                        backgroundColor: isOverBudget ? "var(--pastel-red-text)" : "#111111"
                      }}
                      title={`Actual: ${formatCurrency(dept.actualSpend)}`}
                    />
                  </div>
                  
                  {isOverBudget && (
                    <div style={{ marginTop: "4px" }}>
                      <span className="badge badge-red">
                        OVER BUDGET BY {formatCurrency(dept.actualSpend - dept.budgetLimit)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Alerts: Duplicate Apps & Shadow IT */}
        <div style={{ flex: 1.2, display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Duplicate Apps */}
          <div className="card">
            <h3 className="card-title">Contract Redundancies</h3>
            <p className="card-subtitle">Identified duplicate purchases across departments</p>
            
            {duplicateApps.length === 0 ? (
              <div style={emptyStateStyle}>
                <span className="badge badge-green">No duplicate apps found</span>
              </div>
            ) : (
              <div style={alertListStyle}>
                {duplicateApps.map((app) => (
                  <div key={app.name} style={alertItemStyle}>
                    <div style={alertHeaderStyle}>
                      <span style={{ fontWeight: 600 }}>{app.name}</span>
                      <span className="badge badge-yellow">{app.contractsCount} contracts</span>
                    </div>
                    <p style={alertBodyStyle}>
                      Departments: {app.departments.join(", ")}
                    </p>
                    <p style={alertSubtextStyle}>
                      Combined run-rate: {formatCurrency(app.totalMonthlyCost)}/mo
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Shadow IT Discovered */}
          <div className="card">
            <h3 className="card-title">Shadow IT Auto-Discovery</h3>
            <p className="card-subtitle">Unregistered SaaS domains detected via browser extension</p>

            {discoveredApps.length === 0 ? (
              <div style={emptyStateStyle}>
                <span style={{ color: "var(--text-secondary)", fontSize: "12px" }}>
                  No untracked SaaS active in the last 30 days.
                </span>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {discoveredApps.slice(0, 3).map((disc) => (
                  <div key={disc.id} style={discItemStyle}>
                    <div>
                      <span style={{ fontWeight: 600 }}>{disc.appName}</span>
                      <span style={{ color: "var(--text-muted)", fontSize: "11px", marginLeft: "6px" }}>
                        ({disc.domain})
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "6px", alignItems: "center", marginTop: "4px" }}>
                      <span className="badge badge-gray">{disc.visitCount} visits</span>
                      <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
                        User: {disc.userEmail}
                      </span>
                    </div>
                  </div>
                ))}
                <Link href="/integrations" style={viewAllLinkStyle}>
                  Configure integrations & shadow IT logs &rarr;
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Rightsizing Seat Recommendations */}
      <div className="card" style={{ marginTop: "24px" }}>
        <div style={tableHeaderStyle}>
          <div>
            <h3 className="card-title">Rightsizing Recommendations</h3>
            <p className="card-subtitle">Licenses assigned to users showing low login frequency or inactive status</p>
          </div>
          <div>
            <span className="badge badge-red" style={{ fontSize: "11px" }}>
              Potential savings: {formatCurrency(potentialMonthlySavings)}/mo
            </span>
          </div>
        </div>

        {rightsizingRecommendations.length === 0 ? (
          <div style={emptyStateStyle}>
            <span style={{ color: "var(--text-secondary)" }}>All user accounts show recent activity.</span>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>App</th>
                  <th>Department</th>
                  <th>Days Inactive</th>
                  <th>Cost Impact</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rightsizingRecommendations.slice(0, 5).map((rec) => (
                  <tr key={rec.id}>
                    <td>
                      <div>
                        <div style={{ fontWeight: 500 }}>{rec.userName}</div>
                        <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>{rec.userEmail}</div>
                      </div>
                    </td>
                    <td>{rec.appName}</td>
                    <td>{rec.departmentName}</td>
                    <td>
                      <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>
                        {rec.lastActiveDays} days
                      </span>
                    </td>
                    <td>
                      <span style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}>
                        {formatCurrency(rec.monthlyCost)}/mo
                      </span>
                    </td>
                    <td>
                      <span 
                        className={`badge ${
                          rec.usageStatus === "INACTIVE" ? "badge-red" : "badge-yellow"
                        }`}
                      >
                        {rec.usageStatus}
                      </span>
                    </td>
                    <td>
                      <form action={async () => {
                        "use server";
                        await deprovisionSeatAction(rec.id);
                      }}>
                        <button type="submit" style={actionButtonStyle}>Deprovision</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// Inline Styles for Dashboard Elements
const dashboardContainerStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "24px",
};

const heroHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  borderBottom: "1px solid var(--border-color)",
  paddingBottom: "16px",
};

const titleStyle: React.CSSProperties = {
  fontSize: "24px",
  fontWeight: 700,
  color: "var(--text-primary)",
  letterSpacing: "-0.03em",
};

const subtitleStyle: React.CSSProperties = {
  fontSize: "14px",
  color: "var(--text-secondary)",
  marginTop: "4px",
};

const actionRowStyle: React.CSSProperties = {
  display: "flex",
  gap: "12px",
};

const metricsGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: "20px",
};

const metricCardStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  minHeight: "120px",
};

const savingsCardStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  minHeight: "120px",
  backgroundColor: "var(--pastel-red-bg)",
  border: "1px solid rgba(159, 47, 45, 0.15)",
};

const cardEyebrowStyle: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: "10px",
  fontWeight: 600,
  letterSpacing: "0.06em",
  color: "var(--text-secondary)",
};

const metricValueStyle: React.CSSProperties = {
  fontSize: "28px",
  fontWeight: 700,
  color: "var(--text-primary)",
  letterSpacing: "-0.04em",
  margin: "8px 0",
};

const savingsValueStyle: React.CSSProperties = {
  fontSize: "28px",
  fontWeight: 700,
  color: "var(--pastel-red-text)",
  letterSpacing: "-0.04em",
  margin: "8px 0",
};

const cardSubtextStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "var(--text-secondary)",
};

const midSectionStyle: React.CSSProperties = {
  display: "flex",
  gap: "24px",
  flexWrap: "wrap",
};

const chartWrapperStyle: React.CSSProperties = {
  marginTop: "24px",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};

const chartRowStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};

const chartLabelStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  fontSize: "13px",
};

const barContainerStyle: React.CSSProperties = {
  position: "relative",
  height: "12px",
  width: "100%",
  backgroundColor: "var(--pastel-gray-bg)",
  borderRadius: "2px",
};

const budgetBarStyle: React.CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  height: "100%",
  borderRight: "2px dashed #787774",
  zIndex: 2,
};

const actualBarStyle: React.CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  height: "100%",
  borderRadius: "2px",
  zIndex: 1,
};

const emptyStateStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "center",
  padding: "20px 0",
};

const alertListStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
};

const alertItemStyle: React.CSSProperties = {
  border: "1px solid var(--border-color)",
  borderRadius: "6px",
  padding: "12px",
  backgroundColor: "#FFFFFF",
};

const alertHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  fontSize: "13px",
};

const alertBodyStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "var(--text-secondary)",
  marginTop: "4px",
};

const alertSubtextStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--text-primary)",
  fontWeight: 500,
  marginTop: "6px",
};

const discItemStyle: React.CSSProperties = {
  borderBottom: "1px solid var(--border-color)",
  paddingBottom: "8px",
};

const viewAllLinkStyle: React.CSSProperties = {
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--text-primary)",
  alignSelf: "flex-end",
};

const tableHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginBottom: "16px",
};

const actionButtonStyle: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: 600,
  color: "var(--pastel-red-text)",
  backgroundColor: "var(--pastel-red-bg)",
  border: "none",
  padding: "4px 8px",
  borderRadius: "4px",
  cursor: "pointer",
};
