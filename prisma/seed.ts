import { prisma } from "../lib/db";

// Large arrays of names and emails to generate production-scale data
const FIRST_NAMES = [
  "James", "Mary", "John", "Patricia", "Robert", "Jennifer", "Michael", "Linda", 
  "William", "Elizabeth", "David", "Barbara", "Richard", "Susan", "Joseph", "Jessica",
  "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Nancy", "Daniel", "Lisa",
  "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
  "Steven", "Dorothy", "Paul", "Kimberly", "Andrew", "Emily", "Joshua", "Donna"
];

const LAST_NAMES = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
  "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas",
  "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson", "White",
  "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker", "Young"
];

const DOMAINS = ["saasledger.local", "company.local"];

function generateEmployees(count: number) {
  const employees = [];
  const usedEmails = new Set<string>();
  
  for (let i = 0; i < count; i++) {
    const firstName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
    const lastName = LAST_NAMES[Math.floor(Math.random() * LAST_NAMES.length)];
    const domain = DOMAINS[Math.floor(Math.random() * DOMAINS.length)];
    const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${domain}`;
    
    if (usedEmails.has(email)) {
      i--; // retry
      continue;
    }
    
    usedEmails.add(email);
    employees.push({
      name: `${firstName} ${lastName}`,
      email
    });
  }
  return employees;
}

async function main() {
  console.log("Starting production-scale database seeding...");

  // 1. Clean existing data in dependency order
  await prisma.ssoLog.deleteMany({});
  await prisma.discoveredApp.deleteMany({});
  await prisma.seat.deleteMany({});
  await prisma.subscription.deleteMany({});
  await prisma.department.deleteMany({});
  await prisma.app.deleteMany({});

  console.log("Database cleared.");

  // 2. Seed Catalog Apps (19 modern SaaS products)
  const appData = [
    { name: "Slack", website: "slack.com", category: "Communication", description: "Team communication and collaboration platform." },
    { name: "Zoom", website: "zoom.us", category: "Communication", description: "Video conferencing and meeting software." },
    { name: "Loom", website: "loom.com", category: "Communication", description: "Async video message recording tool." },
    { name: "Intercom", website: "intercom.com", category: "Communication", description: "Customer messaging and live support platform." },
    { name: "Notion", website: "notion.so", category: "Productivity", description: "Connected workspace for docs, wikis, and tasks." },
    { name: "Google Workspace", website: "workspace.google.com", category: "Productivity", description: "Cloud-based collaboration and office suite." },
    { name: "ChatGPT", website: "chatgpt.com", category: "Productivity", description: "Conversational AI and assistant tool." },
    { name: "Figma", website: "figma.com", category: "Design", description: "Collaborative design and prototyping tool." },
    { name: "Canva", website: "canva.com", category: "Design", description: "Visual communication and template design suite." },
    { name: "Miro", website: "miro.com", category: "Design", description: "Visual workspace for team collaboration." },
    { name: "GitHub", website: "github.com", category: "DevTools", description: "Software development hosting and version control platform." },
    { name: "Datadog", website: "datadog.com", category: "DevTools", description: "Cloud monitoring and observability service." },
    { name: "Jira", website: "atlassian.com/software/jira", category: "DevTools", description: "Agile project and bug tracking software." },
    { name: "Salesforce", website: "salesforce.com", category: "Sales", description: "Customer relationship management (CRM) platform." },
    { name: "Hubspot", website: "hubspot.com", category: "Sales", description: "Inbound marketing, sales, and service software." },
    { name: "ZoomInfo", website: "zoominfo.com", category: "Sales", description: "B2B contact database and sales intelligence tool." },
    { name: "Rippling", website: "rippling.com", category: "HR", description: "Unified employee payroll, benefits, and IT manager." },
    { name: "BambooHR", website: "bamboohr.com", category: "HR", description: "HR software for small and medium businesses." },
    { name: "Vanta", website: "vanta.com", category: "Security", description: "Security compliance and automated audit monitoring." }
  ];

  const apps: { [key: string]: any } = {};
  for (const app of appData) {
    apps[app.name] = await prisma.app.create({ data: app });
  }
  console.log(`Seeded ${Object.keys(apps).length} catalog apps.`);

  // 3. Seed Departments (6 departments with realistic budgets)
  const departmentData = [
    { name: "Engineering", budgetLimit: 32000.0, managerEmail: "eng-director@company.local" },
    { name: "Product & Design", budgetLimit: 14000.0, managerEmail: "product-head@company.local" },
    { name: "Sales & Marketing", budgetLimit: 28000.0, managerEmail: "sales-vp@company.local" },
    { name: "Customer Success", budgetLimit: 12000.0, managerEmail: "cs-director@company.local" },
    { name: "HR & Operations", budgetLimit: 7500.0, managerEmail: "hr-head@company.local" },
    { name: "Finance & Legal", budgetLimit: 10000.0, managerEmail: "cfo@company.local" }
  ];

  const depts: { [key: string]: any } = {};
  for (const dept of departmentData) {
    depts[dept.name] = await prisma.department.create({ data: dept });
  }
  console.log(`Seeded ${Object.keys(depts).length} departments.`);

  // 4. Seed Subscriptions
  // We want to trigger several duplicate/redundant contract alerts (e.g. Figma, Zoom, Notion purchased separately)
  // We also want Engineering to exceed budget to test budget warning display ($32k limit, let's make it spend $34.5k)
  const subscriptionsToCreate = [
    // --- Engineering (Over budget setup: Total $34,800/mo) ---
    { app: "Datadog", dept: "Engineering", billingInterval: "MONTHLY", cost: 14500.0, seats: 50, autoRenew: true, renewalDays: 9 },
    { app: "GitHub", dept: "Engineering", billingInterval: "ANNUALLY", cost: 96000.0, seats: 120, autoRenew: true, renewalDays: 145 }, // $8,000/mo
    { app: "Jira", dept: "Engineering", billingInterval: "MONTHLY", cost: 5800.0, seats: 120, autoRenew: true, renewalDays: 12 },
    { app: "Slack", dept: "Engineering", billingInterval: "MONTHLY", cost: 4500.0, seats: 150, autoRenew: true, renewalDays: 20 },
    { app: "Zoom", dept: "Engineering", billingInterval: "MONTHLY", cost: 2000.0, seats: 80, autoRenew: false, renewalDays: 3 }, // Duplicate 1
    
    // --- Product & Design (Total $12,700/mo) ---
    { app: "Figma", dept: "Product & Design", billingInterval: "MONTHLY", cost: 4200.0, seats: 45, autoRenew: true, renewalDays: 15 }, // Duplicate 2
    { app: "Notion", dept: "Product & Design", billingInterval: "ANNUALLY", cost: 24000.0, seats: 60, autoRenew: true, renewalDays: 68 }, // $2,000/mo. Duplicate 3
    { app: "Loom", dept: "Product & Design", billingInterval: "MONTHLY", cost: 1500.0, seats: 50, autoRenew: true, renewalDays: 25 },
    { app: "Slack", dept: "Product & Design", billingInterval: "MONTHLY", cost: 1800.0, seats: 60, autoRenew: true, renewalDays: 20 },
    { app: "Zoom", dept: "Product & Design", billingInterval: "MONTHLY", cost: 1200.0, seats: 50, autoRenew: true, renewalDays: 2 }, // Duplicate 1 (Redundancy)
    { app: "Miro", dept: "Product & Design", billingInterval: "MONTHLY", cost: 2000.0, seats: 40, autoRenew: true, renewalDays: 14 },

    // --- Sales & Marketing (Total $26,400/mo) ---
    { app: "Salesforce", dept: "Sales & Marketing", billingInterval: "ANNUALLY", cost: 180000.0, seats: 75, autoRenew: true, renewalDays: 54 }, // $15,000/mo
    { app: "Hubspot", dept: "Sales & Marketing", billingInterval: "MONTHLY", cost: 6800.0, seats: 40, autoRenew: true, renewalDays: 8 },
    { app: "Zoom", dept: "Sales & Marketing", billingInterval: "MONTHLY", cost: 1800.0, seats: 60, autoRenew: true, renewalDays: 5 }, // Duplicate 1 (Redundancy)
    { app: "Canva", dept: "Sales & Marketing", billingInterval: "MONTHLY", cost: 1500.0, seats: 30, autoRenew: true, renewalDays: 28 },
    { app: "Loom", dept: "Sales & Marketing", billingInterval: "MONTHLY", cost: 1300.0, seats: 45, autoRenew: false, renewalDays: 4 },

    // --- Customer Success (Total $10,800/mo) ---
    { app: "Intercom", dept: "Customer Success", billingInterval: "MONTHLY", cost: 5500.0, seats: 40, autoRenew: true, renewalDays: 18 },
    { app: "Jira", dept: "Customer Success", billingInterval: "MONTHLY", cost: 2500.0, seats: 50, autoRenew: true, renewalDays: 12 },
    { app: "Zoom", dept: "Customer Success", billingInterval: "MONTHLY", cost: 1000.0, seats: 30, autoRenew: true, renewalDays: 5 }, // Duplicate 1 (Redundancy)
    { app: "Slack", dept: "Customer Success", billingInterval: "MONTHLY", cost: 1800.0, seats: 60, autoRenew: true, renewalDays: 20 },

    // --- HR & Operations (Total $6,800/mo) ---
    { app: "Rippling", dept: "HR & Operations", billingInterval: "MONTHLY", cost: 3800.0, seats: 150, autoRenew: true, renewalDays: 11 },
    { app: "BambooHR", dept: "HR & Operations", billingInterval: "MONTHLY", cost: 2000.0, seats: 150, autoRenew: true, renewalDays: 19 },
    { app: "Notion", dept: "HR & Operations", billingInterval: "MONTHLY", cost: 1000.0, seats: 30, autoRenew: false, renewalDays: 1 }, // Duplicate 3 (Redundancy)

    // --- Finance & Legal (Total $9,500/mo) ---
    { app: "Google Workspace", dept: "Finance & Legal", billingInterval: "MONTHLY", cost: 5000.0, seats: 200, autoRenew: true, renewalDays: 16 },
    { app: "Vanta", dept: "Finance & Legal", billingInterval: "ANNUALLY", cost: 54000.0, seats: 10, autoRenew: true, renewalDays: 245 } // $4,500/mo
  ];

  const seededSubscriptions = [];
  for (const s of subscriptionsToCreate) {
    const sub = await prisma.subscription.create({
      data: {
        appId: apps[s.app].id,
        departmentId: depts[s.dept].id,
        billingInterval: s.billingInterval,
        cost: s.cost,
        autoRenew: s.autoRenew,
        nextRenewalDate: new Date(Date.now() + s.renewalDays * 24 * 60 * 60 * 1000),
        totalSeats: s.seats
      },
      include: {
        app: true,
        department: true
      }
    });
    seededSubscriptions.push(sub);
  }
  console.log(`Seeded ${seededSubscriptions.length} SaaS subscriptions.`);

  // 5. Seed Employee Seats & Statuses (450 total seats distributed across active/warning/inactive states)
  const totalEmployeesNeeded = 250;
  const employees = generateEmployees(totalEmployeesNeeded);
  let seatCounter = 0;

  console.log("Seeding seat allocations...");
  for (const sub of seededSubscriptions) {
    // Determine how many seats to populate in DB (cap at totalSeats or random subset)
    const seatsToPopulate = Math.min(sub.totalSeats, 25);
    
    // Assign employees to this subscription
    for (let i = 0; i < seatsToPopulate; i++) {
      const emp = employees[(seatCounter + i) % employees.length];
      
      // Determine usage behavior based on subscription name to simulate realistic targets:
      // Datadog: high inactivity
      // Slack/Workspace: very active
      // Zoom: medium inactivity
      const rand = Math.random();
      let usageStatus = "ACTIVE";
      let activeDaysAgo = Math.floor(Math.random() * 5);

      if (sub.app.name === "Datadog" || sub.app.name === "ZoomInfo" || sub.app.name === "Miro") {
        if (rand > 0.5) {
          usageStatus = "INACTIVE";
          activeDaysAgo = Math.floor(Math.random() * 70) + 31; // 31-100 days
        } else if (rand > 0.3) {
          usageStatus = "WARNING";
          activeDaysAgo = Math.floor(Math.random() * 15) + 15; // 15-30 days
        }
      } else if (sub.app.name === "Slack" || sub.app.name === "Google Workspace") {
        if (rand > 0.95) {
          usageStatus = "INACTIVE";
          activeDaysAgo = Math.floor(Math.random() * 50) + 31;
        } else if (rand > 0.9) {
          usageStatus = "WARNING";
          activeDaysAgo = Math.floor(Math.random() * 10) + 15;
        }
      } else {
        if (rand > 0.8) {
          usageStatus = "INACTIVE";
          activeDaysAgo = Math.floor(Math.random() * 60) + 31;
        } else if (rand > 0.65) {
          usageStatus = "WARNING";
          activeDaysAgo = Math.floor(Math.random() * 15) + 15;
        }
      }

      await prisma.seat.create({
        data: {
          subscriptionId: sub.id,
          userEmail: emp.email,
          userName: emp.name,
          role: i === 0 ? "ADMIN" : "USER",
          lastActiveAt: new Date(Date.now() - activeDaysAgo * 24 * 60 * 60 * 1000),
          usageStatus
        }
      }).catch(() => {
        // Unique index check: email and subscriptionId are unique together
      });
    }
    
    seatCounter += seatsToPopulate;
  }
  console.log("Seeded seat allocations and usage statuses.");

  // 6. Seed DiscoveredApps (Shadow IT Logs)
  const discoveredAppsData = [
    { domain: "miro.com", appName: "Miro", userEmail: "designer.one@company.local", visitCount: 22, lastSeenAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) },
    { domain: "chatgpt.com", appName: "ChatGPT", userEmail: "dev.developer@company.local", visitCount: 88, lastSeenAt: new Date() },
    { domain: "otter.ai", appName: "Otter.ai", userEmail: "sales.person@company.local", visitCount: 14, lastSeenAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
    { domain: "canva.com", appName: "Canva", userEmail: "marketing.specialist@company.local", visitCount: 45, lastSeenAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
    { domain: "trello.com", appName: "Trello", userEmail: "operations.assistant@company.local", visitCount: 31, lastSeenAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
    { domain: "monday.com", appName: "Monday", userEmail: "product.manager@company.local", visitCount: 19, lastSeenAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    { domain: "grammarly.com", appName: "Grammarly", userEmail: "content.writer@company.local", visitCount: 52, lastSeenAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) }
  ];

  await prisma.discoveredApp.createMany({
    data: discoveredAppsData.map(d => ({
      ...d,
      status: "UNTRACKED"
    }))
  });
  console.log(`Seeded ${discoveredAppsData.length} shadow IT discovery records.`);

  // 7. Seed SSO Logs
  const ssoLogsData = [
    { userEmail: "dev.developer@company.local", appName: "Slack", loginCount: 120, lastLoginAt: new Date(), source: "OKTA" },
    { userEmail: "dev.developer@company.local", appName: "GitHub", loginCount: 145, lastLoginAt: new Date(), source: "OKTA" },
    { userEmail: "designer.one@company.local", appName: "Figma", loginCount: 94, lastLoginAt: new Date(), source: "GOOGLE" },
    { userEmail: "sales.person@company.local", appName: "Salesforce", loginCount: 88, lastLoginAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), source: "OKTA" },
    { userEmail: "operations.assistant@company.local", appName: "Google Workspace", loginCount: 110, lastLoginAt: new Date(), source: "GOOGLE" }
  ];

  await prisma.ssoLog.createMany({
    data: ssoLogsData
  });
  console.log("Seeded SSO authentication logs.");
  console.log("Database seeded successfully with production-scale data!");
}

main()
  .catch((e) => {
    console.error("Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    // prisma will automatically handle pool destruction
  });
