"use server";

import { revalidatePath } from "next/cache";
import fs from "fs";
import path from "path";

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch (error) {
    // Ignore static generation store missing error outside Next.js request context (e.g. CLI tests)
  }
}

const SETTINGS_FILE = path.join(process.cwd(), "lib", "settings.json");

export interface AlertSettings {
  slackWebhookUrl: string;
  notifyEmail: string;
  alert30Days: boolean;
  alert7Days: boolean;
  alert1Day: boolean;
}

const DEFAULT_SETTINGS: AlertSettings = {
  slackWebhookUrl: "https://example.com/slack-webhook-placeholder",
  notifyEmail: "ops-alerts@company.local",
  alert30Days: true,
  alert7Days: true,
  alert1Day: false,
};

export async function getAlertSettings(): Promise<AlertSettings> {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const data = fs.readFileSync(SETTINGS_FILE, "utf-8");
      return JSON.parse(data) as AlertSettings;
    }
  } catch (error) {
    console.error("Failed to read settings file:", error);
  }
  return DEFAULT_SETTINGS;
}

export async function saveAlertSettingsAction(formData: FormData) {
  const slackWebhookUrl = formData.get("slackWebhookUrl") as string;
  const notifyEmail = formData.get("notifyEmail") as string;
  const alert30Days = formData.get("alert30Days") === "on";
  const alert7Days = formData.get("alert7Days") === "on";
  const alert1Day = formData.get("alert1Day") === "on";

  const newSettings: AlertSettings = {
    slackWebhookUrl,
    notifyEmail,
    alert30Days,
    alert7Days,
    alert1Day,
  };

  try {
    const dir = path.dirname(SETTINGS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(newSettings, null, 2), "utf-8");
  } catch (error) {
    console.error("Failed to write settings file:", error);
  }

  safeRevalidate("/renewals");
  safeRevalidate("/");
}

// Test trigger action
export async function triggerAlertTest(subName: string, daysLeft: number) {
  const settings = await getAlertSettings();
  console.log(`[ALERT TEST] Sending alert for ${subName} (${daysLeft} days remaining) to Slack: ${settings.slackWebhookUrl} and Email: ${settings.notifyEmail}`);
  return { success: true, message: `Alert test triggered for ${subName}!` };
}
