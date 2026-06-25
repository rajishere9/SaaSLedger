import { Metadata } from "next";
import { prisma } from "../../lib/db";
import { 
  uploadSsoCsvAction, 
  simulateOAuthLoginAction, 
  approveDiscoveredAppAction 
} from "./actions";

export const revalidate = 0; // Disable cache for real-time integrations logs

export const metadata: Metadata = {
  title: "SaaSLedger | SSO & Auto-Discovery Integrations",
  description: "Connect the companion shadow IT browser extension, upload GSuite or Okta log sheets, and simulate OAuth2 logins.",
};

export default async function IntegrationsPage() {
  // Fetch untracked discovered apps
  const discoveredApps = await prisma.discoveredApp.findMany({
    where: { status: "UNTRACKED" },
    orderBy: { lastSeenAt: "desc" },
  });

  // Fetch some sample SSO logs
  const ssoLogs = await prisma.ssoLog.findMany({
    orderBy: { lastLoginAt: "desc" },
    take: 5,
  });

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="container" style={layoutStyle}>
      {/* Title Header */}
      <div style={headerStyle}>
        <h1 style={titleStyle}>Integrations & Discovery</h1>
        <p style={subtitleStyle}>
          Connect auto-discovery agents, import system authentication logs, and simulate shadow IT activity.
        </p>
      </div>

      {/* Top Section: Webhook Setup & SSO Upload */}
      <div style={topGridStyle}>
        {/* Browser Extension Settings */}
        <div className="card">
          <h3 className="card-title">Browser Extension Sync</h3>
          <p className="card-subtitle">Local synchronization endpoint for auto-discovery</p>
          
          <div style={endpointDetailsStyle}>
            <div style={fieldGroupStyle}>
              <span style={fieldLabelStyle}>TARGET API WEBHOOK</span>
              <code style={fieldCodeStyle}>http://localhost:3000/api/discover</code>
            </div>
            
            <div style={fieldGroupStyle}>
              <span style={fieldLabelStyle}>INTEGRATION KEY</span>
              <code style={fieldCodeStyle}>sl_secret_dev_key_2026</code>
            </div>
          </div>

          <div style={instructionTextStyle}>
            <span style={{ fontWeight: 600 }}>Setup Instructions:</span>
            <ol style={olStyle}>
              <li>Open Chrome and navigate to <code style={inlineCodeStyle}>chrome://extensions</code></li>
              <li>Enable <strong>Developer Mode</strong> (top right toggle)</li>
              <li>Click <strong>Load unpacked</strong> and select the <code style={inlineCodeStyle}>/extension</code> directory</li>
              <li>Configure the popup with the endpoints above to sync shadow IT detections.</li>
            </ol>
          </div>
        </div>

        {/* SSO Logs CSV Upload */}
        <div className="card">
          <h3 className="card-title">SSO Authentication Logs</h3>
          <p className="card-subtitle">Import GSuite, Azure AD, or Okta exports to identify duplicate license seats</p>

          <form id="sso-logs-upload-form" action={uploadSsoCsvAction} style={csvFormStyle}>
            <div className="form-group">
              <label htmlFor="integrations-form-csv-file" className="form-label">Select Okta/GSuite CSV Log</label>
              <input 
                id="integrations-form-csv-file"
                type="file" 
                name="csvFile" 
                accept=".csv" 
                className="form-input"
                required 
              />
            </div>
            <button id="integrations-form-csv-submit" type="submit" className="btn-primary" style={{ marginTop: "8px" }}>
              Upload and Analyze
            </button>
          </form>

          <div style={csvFormatGuideStyle}>
            <span style={fieldLabelStyle}>EXPECTED CSV SCHEMA</span>
            <pre style={preCodeStyle}>
{`userEmail,appName,loginCount,lastLoginAt,source
dev1@company.com,Slack,45,2026-06-24T12:00:00Z,OKTA
dev2@company.com,Zoom,12,2026-06-20T10:30:00Z,GOOGLE`}
            </pre>
          </div>
        </div>
      </div>

      {/* Middle Section: Shadow IT Discovery Simulator & Log Views */}
      <div style={midGridStyle}>
        {/* Shadow IT Simulator */}
        <div className="card" style={{ flex: 1.1 }}>
          <h3 className="card-title">Shadow IT Simulator</h3>
          <p className="card-subtitle">Simulate OAuth2 authentication signals into unapproved SaaS vendors</p>

          <form id="shadow-it-simulator-form" action={simulateOAuthLoginAction}>
            <div className="form-group">
              <label htmlFor="simulator-form-user-email" className="form-label">User Email Address</label>
              <select id="simulator-form-user-email" name="userEmail" className="form-select" required>
                <option value="dev1@saasledger.local">John Connor (dev1@saasledger.local)</option>
                <option value="designer1@saasledger.local">Bob Ross (designer1@saasledger.local)</option>
                <option value="sales-manager@saasledger.local">Alice Cooper (sales-manager@saasledger.local)</option>
              </select>
            </div>

            <div style={formRowStyle}>
              <div className="form-group" style={{ flex: 1.2 }}>
                <label htmlFor="simulator-form-app-name" className="form-label">SaaS Vendor Name</label>
                <input 
                  id="simulator-form-app-name"
                  type="text" 
                  name="appName" 
                  className="form-input" 
                  placeholder="Otter.ai" 
                  required 
                />
              </div>
              
              <div className="form-group" style={{ flex: 1 }}>
                <label htmlFor="simulator-form-domain" className="form-label">Domain</label>
                <input 
                  id="simulator-form-domain"
                  type="text" 
                  name="domain" 
                  className="form-input" 
                  placeholder="otter.ai" 
                  required 
                />
              </div>
            </div>

            <button 
              id="simulator-form-submit"
              type="submit" 
              className="btn-secondary" 
              style={{ width: "100%", marginTop: "12px", border: "1px solid #111111" }}
            >
              Fire OAuth Simulated Sign-In
            </button>
          </form>
        </div>

        {/* Recent SSO Logs Table */}
        <div className="card" style={{ flex: 2 }}>
          <h3 className="card-title">SSO Login Activity Records</h3>
          <p className="card-subtitle">Last imported or simulated SSO events matching catalog apps</p>
          
          <div className="table-container" style={{ marginTop: "16px" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>User Email</th>
                  <th>App Name</th>
                  <th>Login Count</th>
                  <th>Last login</th>
                  <th>Provider</th>
                </tr>
              </thead>
              <tbody>
                {ssoLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", color: "var(--text-secondary)" }}>
                      No SSO authentication logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  ssoLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>{log.userEmail}</td>
                      <td>{log.appName}</td>
                      <td style={{ fontFamily: "var(--font-mono)" }}>{log.loginCount} logins</td>
                      <td style={{ fontSize: "12px" }}>{formatDate(log.lastLoginAt)}</td>
                      <td>
                        <span 
                          className={`badge ${
                            log.source === "OKTA" ? "badge-blue" : "badge-yellow"
                          }`}
                        >
                          {log.source}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom Section: Discovered Untracked Apps (Actionable Table) */}
      <div className="card" style={{ marginTop: "24px" }}>
        <h3 className="card-title">Discovered Shadow IT Apps</h3>
        <p className="card-subtitle">List of unapproved SaaS domains captured by active discovery. Approve them to add them to your catalog.</p>

        {discoveredApps.length === 0 ? (
          <div style={emptyStateStyle}>
            <span style={{ color: "var(--text-secondary)" }}>No unapproved shadow IT apps currently active.</span>
          </div>
        ) : (
          <div className="table-container" style={{ marginTop: "16px" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>SaaS Application</th>
                  <th>Domain</th>
                  <th>First Logged User</th>
                  <th>Total Activity Count</th>
                  <th>Last Active Date</th>
                  <th>Catalog Status</th>
                  <th style={{ textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {discoveredApps.map((disc) => (
                  <tr key={disc.id}>
                    <td style={{ fontWeight: 600 }}>{disc.appName}</td>
                    <td style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}>{disc.domain}</td>
                    <td>{disc.userEmail}</td>
                    <td style={{ fontFamily: "var(--font-mono)", fontWeight: 500 }}>
                      {disc.visitCount} logs
                    </td>
                    <td>{formatDate(disc.lastSeenAt)}</td>
                    <td>
                      <span className="badge badge-red">UNAPPROVED</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <form action={async () => {
                        "use server";
                        await approveDiscoveredAppAction(disc.id);
                      }}>
                        <button type="submit" style={approveButtonStyle}>
                          Approve & Catalog
                        </button>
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

const topGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: "24px",
};

const endpointDetailsStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  padding: "16px 0",
};

const fieldGroupStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};

const fieldLabelStyle: React.CSSProperties = {
  fontSize: "9px",
  fontFamily: "var(--font-mono)",
  fontWeight: 600,
  letterSpacing: "0.06em",
  color: "var(--text-secondary)",
};

const fieldCodeStyle: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: "12px",
  backgroundColor: "var(--pastel-gray-bg)",
  color: "var(--pastel-gray-text)",
  padding: "6px 10px",
  borderRadius: "4px",
  border: "1px solid var(--border-color)",
};

const instructionTextStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "var(--text-secondary)",
  marginTop: "8px",
  borderTop: "1px solid var(--border-color)",
  paddingTop: "12px",
};

const olStyle: React.CSSProperties = {
  marginLeft: "18px",
  marginTop: "6px",
  display: "flex",
  flexDirection: "column",
  gap: "4px",
};

const inlineCodeStyle: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  backgroundColor: "var(--pastel-gray-bg)",
  padding: "2px 4px",
  borderRadius: "2px",
  fontSize: "11px",
};

const csvFormStyle: React.CSSProperties = {
  padding: "16px 0",
};

const csvFormatGuideStyle: React.CSSProperties = {
  marginTop: "12px",
  borderTop: "1px solid var(--border-color)",
  paddingTop: "12px",
};

const preCodeStyle: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: "11px",
  backgroundColor: "#F7F6F3",
  padding: "10px",
  borderRadius: "6px",
  border: "1px solid var(--border-color)",
  color: "var(--text-primary)",
  marginTop: "6px",
  overflowX: "auto",
};

const midGridStyle: React.CSSProperties = {
  display: "flex",
  gap: "24px",
  flexWrap: "wrap",
  marginTop: "12px",
};

const formRowStyle: React.CSSProperties = {
  display: "flex",
  gap: "12px",
};

const emptyStateStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "center",
  padding: "32px 0",
};

const approveButtonStyle: React.CSSProperties = {
  fontSize: "11px",
  fontWeight: 600,
  color: "var(--pastel-green-text)",
  backgroundColor: "var(--pastel-green-bg)",
  border: "none",
  padding: "4px 8px",
  borderRadius: "4px",
  cursor: "pointer",
};
