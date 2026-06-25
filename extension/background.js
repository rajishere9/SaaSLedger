// Map of domain patterns to App names
const SAAS_DOMAINS = {
  "slack.com": "Slack",
  "zoom.us": "Zoom",
  "notion.so": "Notion",
  "figma.com": "Figma",
  "github.com": "GitHub",
  "datadog.com": "Datadog",
  "salesforce.com": "Salesforce",
  "canva.com": "Canva",
  "miro.com": "Miro",
  "chatgpt.com": "ChatGPT",
  "openai.com": "ChatGPT",
  "otter.ai": "Otter.ai"
};

// Cooldown cache (domain -> timestamp) to prevent spamming pings
const lastReported = {};
const COOLDOWN_MS = 60 * 1000; // 1 minute

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete" && tab.url) {
    try {
      const url = new URL(tab.url);
      const hostname = url.hostname.toLowerCase();
      
      // Find matching SaaS app
      let matchedApp = null;
      let matchedDomain = null;
      
      for (const [domainPattern, appName] of Object.entries(SAAS_DOMAINS)) {
        if (hostname === domainPattern || hostname.endsWith("." + domainPattern)) {
          matchedApp = appName;
          matchedDomain = domainPattern;
          break;
        }
      }

      if (matchedApp && matchedDomain) {
        const now = Date.now();
        if (lastReported[matchedDomain] && (now - lastReported[matchedDomain] < COOLDOWN_MS)) {
          console.log(`[SaaSLedger] Ignored ping for ${matchedApp} (cooldown active)`);
          return;
        }
        
        lastReported[matchedDomain] = now;
        sendDiscoveryPing(matchedDomain, matchedApp);
      }
    } catch (e) {
      console.error("[SaaSLedger] URL parsing error:", e);
    }
  }
});

function sendDiscoveryPing(domain, appName) {
  // Retrieve settings from local storage
  chrome.storage.local.get({
    apiEndpoint: "http://localhost:3000/api/discover",
    apiKey: "sl_secret_dev_key_2026",
    userEmail: "dev1@saasledger.local"
  }, (items) => {
    console.log(`[SaaSLedger] Visited ${appName} (${domain}). Reporting to ${items.apiEndpoint} as ${items.userEmail}...`);
    
    fetch(items.apiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        domain: domain,
        appName: appName,
        userEmail: items.userEmail,
        key: items.apiKey
      })
    })
    .then(response => {
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      console.log("[SaaSLedger] Report successful:", data);
      
      // Update extension popup about the last action
      chrome.storage.local.set({
        lastSyncApp: appName,
        lastSyncTime: new Date().toLocaleTimeString(),
        lastSyncStatus: data.discovered ? "Discovered Shadow IT" : "Logged Active Seat Usage"
      });
    })
    .catch(error => {
      console.error("[SaaSLedger] Failed to send discovery report:", error);
      chrome.storage.local.set({
        lastSyncStatus: "Failed to Sync with Server"
      });
    });
  });
}
