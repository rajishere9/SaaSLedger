import { Metadata } from "next";
import { prisma } from "../../lib/db";
import { 
  createSubscriptionAction, 
  deleteSubscriptionAction, 
  deprovisionSeatAction 
} from "./actions";

export const revalidate = 0; // Disable cache for real-time updates

export const metadata: Metadata = {
  title: "SaaSLedger | Manage Subscriptions & Licenses",
  description: "Track all your SaaS contracts, billing cycles, costs, and departmental license seat assignments in one dashboard.",
};

export default async function SubscriptionsPage() {
  // 1. Fetch data
  const subscriptions = await prisma.subscription.findMany({
    include: {
      app: true,
      department: true,
      seats: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const apps = await prisma.app.findMany({
    orderBy: { name: "asc" },
  });

  const departments = await prisma.department.findMany({
    orderBy: { name: "asc" },
  });

  // Helpers
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="container" style={layoutStyle}>
      {/* Page Title */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>Subscriptions & Licenses</h1>
        <p style={subtitleStyle}>
          Manage active vendor contracts, departmental seat allocations, and cost center assignments.
        </p>
      </div>

      {/* Main Split Layout */}
      <div style={splitLayoutStyle}>
        {/* Left Column: Subscriptions List */}
        <div style={leftColStyle}>
          {subscriptions.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "40px" }}>
              <p style={{ color: "var(--text-secondary)" }}>No active subscriptions found. Add one on the right.</p>
            </div>
          ) : (
            <div style={listWrapperStyle}>
              {subscriptions.map((sub) => {
                const monthlyCost = sub.billingInterval === "ANNUALLY" ? sub.cost / 12 : sub.cost;
                const activeSeats = sub.seats.length;
                const unassignedSeats = Math.max(0, sub.totalSeats - activeSeats);

                return (
                  <div key={sub.id} className="card" style={subCardStyle}>
                    {/* Top Row: App info & Actions */}
                    <div style={cardHeaderStyle}>
                      <div>
                        <div style={appRowStyle}>
                          <h3 style={appNameStyle}>{sub.app.name}</h3>
                          <span className="badge badge-gray">{sub.app.category}</span>
                          <span style={deptBadgeStyle}>{sub.department.name}</span>
                        </div>
                        <p style={appWebsiteStyle}>{sub.app.website}</p>
                      </div>
                      
                      {/* Delete form */}
                      <form action={async () => {
                        "use server";
                        await deleteSubscriptionAction(sub.id);
                      }}>
                        <button type="submit" style={deleteButtonStyle}>
                          Remove Contract
                        </button>
                      </form>
                    </div>

                    {/* Middle Row: Contract Details */}
                    <div style={detailsGridStyle}>
                      <div style={detailItemStyle}>
                        <span style={detailLabelStyle}>CONTRACT COST</span>
                        <span style={detailValueStyle}>
                          {formatCurrency(sub.cost)}
                          <span style={detailIntervalStyle}>/{sub.billingInterval.toLowerCase()}</span>
                        </span>
                        <span style={detailSubtextStyle}>
                          {sub.billingInterval === "ANNUALLY" ? `(${formatCurrency(monthlyCost)}/mo)` : "Direct run rate"}
                        </span>
                      </div>

                      <div style={detailItemStyle}>
                        <span style={detailLabelStyle}>SEATS & UTILIZATION</span>
                        <span style={detailValueStyle}>
                          {activeSeats} <span style={{ fontSize: "12px", color: "var(--text-secondary)", fontWeight: 400 }}>of</span> {sub.totalSeats}
                        </span>
                        <span style={detailSubtextStyle}>
                          {unassignedSeats > 0 ? `${unassignedSeats} seats unassigned` : "Fully utilized"}
                        </span>
                      </div>

                      <div style={detailItemStyle}>
                        <span style={detailLabelStyle}>RENEWAL DATE</span>
                        <span style={detailValueStyle}>{formatDate(sub.nextRenewalDate)}</span>
                        <span style={detailSubtextStyle}>
                          {sub.autoRenew ? "Auto-renews" : "Manual review required"}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Row: Collapsible Seat Allocations */}
                    <div style={collapsibleWrapperStyle}>
                      <details style={detailsElementStyle}>
                        <summary style={summaryElementStyle}>
                          Show Seat Allocations ({activeSeats} active users)
                        </summary>
                        
                        <div style={detailsContentStyle}>
                          {sub.seats.length === 0 ? (
                            <p style={noSeatsStyle}>No active seats allocated. Active discovery or manual entry required.</p>
                          ) : (
                            <table className="table" style={{ width: "100%", marginTop: "12px" }}>
                              <thead>
                                <tr>
                                  <th>User Email</th>
                                  <th>Name</th>
                                  <th>Last Active</th>
                                  <th>Status</th>
                                  <th style={{ textAlign: "right" }}>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {sub.seats.map((seat) => (
                                  <tr key={seat.id}>
                                    <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                                      {seat.userEmail}
                                    </td>
                                    <td>{seat.userName}</td>
                                    <td style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                                      {seat.lastActiveAt ? formatDate(seat.lastActiveAt) : "Never"}
                                    </td>
                                    <td>
                                      <span 
                                        className={`badge ${
                                          seat.usageStatus === "ACTIVE" 
                                            ? "badge-green" 
                                            : seat.usageStatus === "WARNING" 
                                            ? "badge-yellow" 
                                            : "badge-red"
                                        }`}
                                      >
                                        {seat.usageStatus}
                                      </span>
                                    </td>
                                    <td style={{ textAlign: "right" }}>
                                      <form action={async () => {
                                        "use server";
                                        await deprovisionSeatAction(seat.id);
                                      }}>
                                        <button type="submit" style={deprovisionButtonStyle}>
                                          Deprovision
                                        </button>
                                      </form>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </details>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Add Subscription Form */}
        <div style={rightColStyle}>
          <div className="card" style={{ position: "sticky", top: "84px" }}>
            <h3 className="card-title">Add Subscription</h3>
            <p className="card-subtitle">Register a new SaaS vendor contract and allocate seats.</p>

            <form id="add-subscription-form" action={createSubscriptionAction}>
              {/* Select App */}
              <div className="form-group">
                <label htmlFor="sub-form-app-id" className="form-label">SaaS Vendor</label>
                <select id="sub-form-app-id" name="appId" className="form-select" required defaultValue="">
                  <option value="" disabled>Select a vendor...</option>
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name} ({app.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Select Department */}
              <div className="form-group">
                <label htmlFor="sub-form-dept-id" className="form-label">Cost Center (Department)</label>
                <select id="sub-form-dept-id" name="departmentId" className="form-select" required defaultValue="">
                  <option value="" disabled>Select a department...</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Cost & Interval */}
              <div style={formRowStyle}>
                <div className="form-group" style={{ flex: 1.2 }}>
                  <label htmlFor="sub-form-cost" className="form-label">Contract Cost ($)</label>
                  <input 
                    id="sub-form-cost"
                    type="number" 
                    name="cost" 
                    className="form-input" 
                    placeholder="250.00" 
                    step="0.01" 
                    min="0" 
                    required 
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label htmlFor="sub-form-billing-interval" className="form-label">Billing Cycle</label>
                  <select id="sub-form-billing-interval" name="billingInterval" className="form-select" required defaultValue="MONTHLY">
                    <option value="MONTHLY">Monthly</option>
                    <option value="ANNUALLY">Annually</option>
                  </select>
                </div>
              </div>

              {/* Total Seats */}
              <div className="form-group">
                <label htmlFor="sub-form-total-seats" className="form-label">Purchased Licenses (Seats)</label>
                <input 
                  id="sub-form-total-seats"
                  type="number" 
                  name="totalSeats" 
                  className="form-input" 
                  placeholder="10" 
                  min="1" 
                  required 
                />
              </div>

              {/* Next Renewal Date */}
              <div className="form-group">
                <label htmlFor="sub-form-next-renewal" className="form-label">Next Renewal Date</label>
                <input 
                  id="sub-form-next-renewal"
                  type="date" 
                  name="nextRenewalDate" 
                  className="form-input" 
                  required 
                />
              </div>

              {/* Auto Renew options */}
              <div className="form-group">
                <label htmlFor="sub-form-auto-renew" className="form-label">Renewal Action</label>
                <select id="sub-form-auto-renew" name="autoRenew" className="form-select" defaultValue="true">
                  <option value="true">Auto-renews automatically</option>
                  <option value="false">Requires manual intervention</option>
                </select>
              </div>

              {/* Submit Button */}
              <button 
                id="sub-form-submit-btn"
                type="submit" 
                className="btn-primary" 
                style={{ width: "100%", marginTop: "12px", display: "block" }}
              >
                Register Contract
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

// Styles
const layoutStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "24px",
};

const headerStyle: React.CSSProperties = {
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

const splitLayoutStyle: React.CSSProperties = {
  display: "flex",
  gap: "24px",
  flexWrap: "wrap",
};

const leftColStyle: React.CSSProperties = {
  flex: 2,
  minWidth: "320px",
};

const rightColStyle: React.CSSProperties = {
  flex: 1,
  minWidth: "280px",
};

const listWrapperStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "24px",
};

const subCardStyle: React.CSSProperties = {
  backgroundColor: "var(--surface-card)",
  border: "1px solid var(--border-color)",
  borderRadius: "var(--radius-lg)",
  padding: "24px",
};

const cardHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  borderBottom: "1px solid var(--border-color)",
  paddingBottom: "12px",
};

const appRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  flexWrap: "wrap",
};

const appNameStyle: React.CSSProperties = {
  fontSize: "16px",
  fontWeight: 700,
  color: "var(--text-primary)",
};

const appWebsiteStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "var(--text-secondary)",
  marginTop: "2px",
};

const deptBadgeStyle: React.CSSProperties = {
  fontSize: "10px",
  fontWeight: 600,
  color: "var(--text-secondary)",
  backgroundColor: "var(--pastel-gray-bg)",
  padding: "2px 8px",
  borderRadius: "4px",
};

const deleteButtonStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--pastel-red-text)",
  backgroundColor: "var(--pastel-red-bg)",
  border: "none",
  padding: "4px 10px",
  borderRadius: "4px",
  cursor: "pointer",
  fontWeight: 600,
};

const detailsGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, 1fr)",
  gap: "16px",
  padding: "16px 0",
  borderBottom: "1px solid var(--border-color)",
};

const detailItemStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};

const detailLabelStyle: React.CSSProperties = {
  fontSize: "9px",
  fontFamily: "var(--font-mono)",
  fontWeight: 600,
  letterSpacing: "0.06em",
  color: "var(--text-secondary)",
};

const detailValueStyle: React.CSSProperties = {
  fontSize: "16px",
  fontWeight: 700,
  color: "var(--text-primary)",
  letterSpacing: "-0.02em",
};

const detailIntervalStyle: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: 400,
  color: "var(--text-secondary)",
};

const detailSubtextStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--text-secondary)",
};

const collapsibleWrapperStyle: React.CSSProperties = {
  paddingTop: "12px",
};

const detailsElementStyle: React.CSSProperties = {
  cursor: "pointer",
  outline: "none",
};

const summaryElementStyle: React.CSSProperties = {
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--text-primary)",
  userSelect: "none",
  listStyle: "none",
  display: "flex",
  alignItems: "center",
  gap: "4px",
};

const detailsContentStyle: React.CSSProperties = {
  cursor: "default",
};

const noSeatsStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "var(--text-secondary)",
  padding: "16px 0",
};

const deprovisionButtonStyle: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: 600,
  color: "var(--pastel-red-text)",
  backgroundColor: "transparent",
  border: "none",
  cursor: "pointer",
};

const formRowStyle: React.CSSProperties = {
  display: "flex",
  gap: "12px",
};
