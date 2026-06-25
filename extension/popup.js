document.addEventListener("DOMContentLoaded", () => {
  const apiEndpointInput = document.getElementById("apiEndpoint");
  const apiKeyInput = document.getElementById("apiKey");
  const userEmailInput = document.getElementById("userEmail");
  const saveBtn = document.getElementById("saveBtn");
  
  const lastAppSpan = document.getElementById("lastApp");
  const syncTimeSpan = document.getElementById("syncTime");
  const syncStatusSpan = document.getElementById("syncStatus");

  // 1. Load settings from storage
  chrome.storage.local.get({
    apiEndpoint: "http://localhost:3000/api/discover",
    apiKey: "sl_secret_dev_key_2026",
    userEmail: "dev1@saasledger.local",
    lastSyncApp: "-",
    lastSyncTime: "-",
    lastSyncStatus: "Inactive"
  }, (items) => {
    apiEndpointInput.value = items.apiEndpoint;
    apiKeyInput.value = items.apiKey;
    userEmailInput.value = items.userEmail;
    
    lastAppSpan.textContent = items.lastSyncApp;
    syncTimeSpan.textContent = items.lastSyncTime;
    syncStatusSpan.textContent = items.lastSyncStatus;
    
    // Color code sync states
    updateStatusColor(items.lastSyncStatus);
  });

  // 2. Save settings to storage
  saveBtn.addEventListener("click", () => {
    const apiEndpoint = apiEndpointInput.value.trim();
    const apiKey = apiKeyInput.value.trim();
    const userEmail = userEmailInput.value.trim();
    
    if (!apiEndpoint || !apiKey || !userEmail) {
      alert("All fields are required.");
      return;
    }

    chrome.storage.local.set({
      apiEndpoint,
      apiKey,
      userEmail
    }, () => {
      saveBtn.textContent = "Saved!";
      saveBtn.style.backgroundColor = "#346538"; // green feedback
      
      setTimeout(() => {
        saveBtn.textContent = "Save Settings";
        saveBtn.style.backgroundColor = "#111111"; // restore
      }, 1500);
    });
  });

  // Helper to color sync state badge
  function updateStatusColor(status) {
    if (status.includes("Shadow")) {
      syncStatusSpan.style.color = "var(--pastel-red-text, #9F2F2D)";
    } else if (status.includes("Usage")) {
      syncStatusSpan.style.color = "var(--pastel-green-text, #346538)";
    } else if (status.includes("Failed")) {
      syncStatusSpan.style.color = "#9F2F2D";
    } else {
      syncStatusSpan.style.color = "#787774";
    }
  }
});
