# 💸 SaaSLedger

> **Open-Source SaaS Spend & License Manager**  
> *The end of the "manage your subscriptions in Google Sheets" era.*

SaaSLedger is an open-source alternative to expensive enterprise SaaS management platforms (like Torii, Zylo, and Lumos). Designed for startups, IT admins, and operational teams, it gives you complete data sovereignty and visibility over your recurring software spend, seat utilization, contract renewals, and shadow IT.

Built with a clean, high-contrast, premium **Premium Utilitarian Minimalism (Minimalist-UI)** design language.

---

## 🚀 Key Features

*   **SaaS App Catalog**: Maintain a registry of approved vendors and categorized applications.
*   **Spend Run-Rate Dashboard**: View real-time Monthly and Annualized run-rates with interactive department budget comparisons.
*   **Per-App Seat Tracking**: Track assigned seats, identify inactive users, and calculate rightsizing savings.
*   **Duplicate Contract Alarms**: Automatically flags redundant app purchases (e.g. Sales, Product, and Eng all paying for Zoom separately).
*   **Upcoming Renewals Timeline**: Cron-like renewal calendar displaying active alerts based on days remaining.
*   **Alert Configurations**: Simulate automated alerts to custom Slack Incoming Webhook URLs and Ops emails.
*   **SSO Login Frequency Integrations**: Upload Okta or GSuite log files to crosscheck seat usage metrics against login frequencies.
*   **Shadow IT Auto-Discovery Extension**: Companion Manifest V3 Chrome/Firefox browser extension that monitors active tab hostname matches and logs visits to unapproved SaaS domains in real-time.

---

## 🛠️ Technology Stack

*   **Frontend & Backend**: Next.js 16 (App Router, Server Actions, React Server Components)
*   **Database**: PostgreSQL 16
*   **ORM**: Prisma 7 (utilizing TypeScript Config and Driver Adapters)
*   **Environment**: Docker Compose
*   **Styling**: Premium Utilitarian Minimalism (Standard CSS Variables + CSS Modules, zero-JS layout grids)
*   **Browser Extension**: Chrome Manifest V3 (Vanilla JS, Service Workers, Local Storage)

---

## ⚡ Quick Start

### Prerequisites
- Node.js (v20+)
- npm (or yarn / pnpm)
- Docker & Docker Compose

### 1. Clone the repository
```bash
git clone https://github.com/rajishere9/SaaSLedger.git
cd SaaSLedger
```

### 2. Start PostgreSQL Container
Spin up the database image using Docker Compose:
```bash
docker-compose up -d
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Push Database Schema & Run Seeds
This will align the PostgreSQL tables with the Prisma 7 schema and seed the database with production-scale mock contracts, seat allocations, and shadow IT records:
```bash
npx prisma generate
npx prisma db push
npx prisma db seed
```

### 5. Run the Next.js Dev Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the analytics dashboard.

---

## 🌐 Setting Up the Shadow IT Browser Extension

1. Open Chrome (or any Chromium browser) and navigate to `chrome://extensions`.
2. Enable **Developer Mode** using the toggle switch in the top-right corner.
3. Click **Load unpacked** in the top-left and select the `/extension` directory from the root of this project.
4. Open the extension popup to view connection details. The default local development endpoint and integration key are pre-configured:
   - **Target Webhook**: `http://localhost:3000/api/discover`
   - **API Key**: `sl_secret_dev_key_2026`
   - **Mock Identity**: `dev1@saasledger.local`
5. Test the discovery by navigating to SaaS dashboards like `github.com` or `notion.so` and check the **Integrations** tab in SaaSLedger to approve or monitor the discovery log.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the issues page.
1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
