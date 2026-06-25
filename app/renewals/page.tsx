import { Metadata } from "next";
import { prisma } from "../../lib/db";
import { getAlertSettings, saveAlertSettingsAction, triggerAlertTest } from "./actions";

export const revalidate = 0; // Disable cache for real-time renewals calculations

export const metadata: Metadata = {
  title: "SaaSLedger | Renewal Calendar & Alert Configurations",
  description: "Monitor upcoming subscription renewal dates and configure automated Slack webhook and Email alerts.",
};

export default async function RenewalsPage() {
  // 1. Fetch data
  const subscriptions = await prisma.subscription.findMany({
    include: {
      app: true,
      department: true,
    },
    orderBy: {
      nextRenewalDate: "asc",
    },
  });

  const settings = await getAlertSettings();

  // Helper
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

  // eslint-disable-next-line react-hooks/purity
  const currentTimestamp = Date.now();

  // Group subscriptions into buckets by days remaining
  const renewals = subscriptions.map((sub) => {
    const timeDiff = new Date(sub.nextRenewalDate).getTime() - currentTimestamp;
    const daysRemaining = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
    return {
      ...sub,
      daysRemaining,
    };
  });

  return (
    <div className="container" style={layoutStyle}>
      {/* Title Header */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>Renewal Calendar & Alerts</h1>
        <p style={subtitleStyle}>
          Monitor upcoming contract renewals and manage Slack and Email notification systems.
        </p>
      </div>

      <div style={splitLayoutStyle}>
        {/* Left Column: Renewal Timeline */}
        <div style={leftColStyle}>
          <h2 style={sectionTitleStyle}>Renewal Timeline</h2>
          
          {renewals.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "40px" }}>
              <p style={{ color: "var(--text-secondary)" }}>No active subscriptions configured. Create one to see renewals.</p>
            </div>
          ) : (
            <div style={timelineWrapperStyle}>
              {renewals.map((sub) => {
                const isUrgent = sub.daysRemaining <= 7;
                const isWarning = sub.daysRemaining > 7 && sub.daysRemaining <= 30;

                // Pick badge class and color
                let badgeClass = "badge-gray";
                let daysLabel = `${sub.daysRemaining} days left`;
                
                if (sub.daysRemaining < 0) {
                  badgeClass = "badge-red";
                  daysLabel = `Overdue by ${Math.abs(sub.daysRemaining)} days`;
                } else if (isUrgent) {
                  badgeClass = "badge-red";
                  daysLabel = `${sub.daysRemaining} days left`;
                } else if (isWarning) {
                  badgeClass = "badge-yellow";
                  daysLabel = `${sub.daysRemaining} days left`;
                } else if (sub.daysRemaining <= 60) {
                  badgeClass = "badge-blue";
                  daysLabel = `${sub.daysRemaining} days left`;
                }

                return (
                  <div key={sub.id} className="card" style={timelineCardStyle}>
                    <div style={cardLeftStyle}>
                      <span className={`badge ${badgeClass}`} style={daysBadgeStyle}>
                        {daysLabel}
                      </span>
                      
                      <div style={appInfoStyle}>
                        <h3 style={appNameStyle}>{sub.app.name}</h3>
                        <span style={deptLabelStyle}>{sub.department.name}</span>
                      </div>
                    </div>

                    <div style={cardRightStyle}>
                      <div style={costInfoStyle}>
                        <span style={costValueStyle}>{formatCurrency(sub.cost)}</span>
                        <span style={costIntervalStyle}>/{sub.billingInterval.toLowerCase()}</span>
                      </div>
                      
                      <div style={dateInfoStyle}>
                        <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>RENEWAL:</span>
                        <span style={dateValueStyle}>{formatDate(sub.nextRenewalDate)}</span>
                      </div>

                      {/* Alert Simulator Test Button */}
                      <form action={async () => {
                        "use server";
                        await triggerAlertTest(sub.app.name, sub.daysRemaining);
                      }}>
                        <button type="submit" style={testAlertButtonStyle}>
                          Test Alert
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Settings Form */}
        <div style={rightColStyle}>
          <div className="card">
            <h3 className="card-title">Alert Configurations</h3>
            <p className="card-subtitle">
              Set automated integration endpoints to receive Slack or Email digests before renewal dates.
            </p>

            <form id="alert-settings-form" action={saveAlertSettingsAction}>
              {/* Slack Webhook */}
              <div className="form-group">
                <label htmlFor="alerts-form-slack-webhook" className="form-label">Slack Webhook URL</label>
                <input 
                  id="alerts-form-slack-webhook"
                  type="url" 
                  name="slackWebhookUrl" 
                  className="form-input" 
                  placeholder="https://hooks.slack.com/services/..."
                  defaultValue={settings.slackWebhookUrl}
                />
              </div>

              {/* Email Address */}
              <div className="form-group">
                <label htmlFor="alerts-form-notify-email" className="form-label">Digest Email Address</label>
                <input 
                  id="alerts-form-notify-email"
                  type="email" 
                  name="notifyEmail" 
                  className="form-input" 
                  placeholder="ops-alerts@company.com"
                  defaultValue={settings.notifyEmail}
                  required
                />
              </div>

              {/* Toggle Checkboxes */}
              <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <span style={settingsGroupLabelStyle}>Notification Rules</span>
                
                <label htmlFor="alerts-form-alert-30" style={checkboxLabelStyle}>
                  <input 
                    id="alerts-form-alert-30"
                    type="checkbox" 
                    name="alert30Days" 
                    defaultChecked={settings.alert30Days} 
                    style={checkboxInputStyle}
                  />
                  <span>Alert 30 days before renewal</span>
                </label>

                <label htmlFor="alerts-form-alert-7" style={checkboxLabelStyle}>
                  <input 
                    id="alerts-form-alert-7"
                    type="checkbox" 
                    name="alert7Days" 
                    defaultChecked={settings.alert7Days} 
                    style={checkboxInputStyle}
                  />
                  <span>Alert 7 days before renewal</span>
                </label>

                <label htmlFor="alerts-form-alert-1" style={checkboxLabelStyle}>
                  <input 
                    id="alerts-form-alert-1"
                    type="checkbox" 
                    name="alert1Day" 
                    defaultChecked={settings.alert1Day} 
                    style={checkboxInputStyle}
                  />
                  <span>Alert 1 day before renewal (Urgent)</span>
                </label>
              </div>

              {/* Save Settings */}
              <button 
                id="alerts-form-submit-btn"
                type="submit" 
                className="btn-primary" 
                style={{ width: "100%", marginTop: "24px", display: "block" }}
              >
                Save Settings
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
  flex: 1.1,
  minWidth: "280px",
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: "16px",
  fontWeight: 600,
  color: "var(--text-primary)",
  marginBottom: "16px",
};

const timelineWrapperStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};

const timelineCardStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "16px 20px",
  flexWrap: "wrap",
  gap: "16px",
};

const cardLeftStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "16px",
};

const daysBadgeStyle: React.CSSProperties = {
  minWidth: "90px",
  justifyContent: "center",
};

const appInfoStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "2px",
};

const appNameStyle: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 700,
  color: "var(--text-primary)",
};

const deptLabelStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--text-secondary)",
};

const cardRightStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "24px",
  flexWrap: "wrap",
};

const costInfoStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "baseline",
};

const costValueStyle: React.CSSProperties = {
  fontSize: "15px",
  fontWeight: 700,
  color: "var(--text-primary)",
};

const costIntervalStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "var(--text-secondary)",
};

const dateInfoStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-end",
};

const dateValueStyle: React.CSSProperties = {
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--text-primary)",
  fontFamily: "var(--font-mono)",
};

const testAlertButtonStyle: React.CSSProperties = {
  fontSize: "10px",
  fontWeight: 600,
  color: "var(--pastel-blue-text)",
  backgroundColor: "var(--pastel-blue-bg)",
  border: "none",
  padding: "4px 8px",
  borderRadius: "4px",
  cursor: "pointer",
};

const settingsGroupLabelStyle: React.CSSProperties = {
  fontSize: "11px",
  fontFamily: "var(--font-mono)",
  fontWeight: 600,
  color: "var(--text-secondary)",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
  borderBottom: "1px solid var(--border-color)",
  paddingBottom: "4px",
  marginBottom: "4px",
};

const checkboxLabelStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  cursor: "pointer",
  color: "var(--text-primary)",
};

const checkboxInputStyle: React.CSSProperties = {
  cursor: "pointer",
};
