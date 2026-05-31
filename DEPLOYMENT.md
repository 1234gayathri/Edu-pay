# Deployment Guide for EduPay (TanStack Start + Turso + Vercel)

This guide provides step-by-step instructions on deploying the EduPay project to production.

---

## 🏗️ Architecture Overview

EduPay is built using **TanStack Start** (Vite + Vinxi + Server Functions) and **libSQL/SQLite**.
1. **Frontend & Server Functions**: Hosted on **Vercel** as a full-stack serverless deployment.
2. **Database**: Hosted on **Turso** (distributed SQLite/libSQL), offering extremely low latency and 9GB free tier storage.

---

## 📊 Phase 1: Set up Turso Database

Since the application uses `libSQL`, the hosted version **Turso** is the ideal production database.

1. **Create a Turso Account**:
   - Go to [Turso](https://turso.tech/) and sign up for a free account.

2. **Create a Database**:
   - You can do this in the Turso Web UI or via the CLI:
     ```bash
     turso db create edupay-db
     ```

3. **Retrieve Database Connection Details**:
   - **Database URL**:
     - Web UI: Copy the `URL` shown on the database details page.
     - CLI: Run `turso db show edupay-db --url`
     - *Format*: `libsql://edupay-db-[username].turso.io`
   - **Auth Token**:
     - Web UI: Click **Generate Token** under Database settings.
     - CLI: Run `turso db tokens create edupay-db`
     - *Format*: A long JWT string.

Keep these two values handy. You will add them to Vercel as Environment Variables.

---

## 🐙 Phase 2: Push Code to GitHub

1. Create a new repository on your GitHub account.
2. In your local terminal, run the following commands to initialize Git and push the repository:
   ```bash
   git init
   git add .
   git commit -m "Configure deployment"
   git branch -M main
   git remote add origin <your-github-repo-url>
   git push -u origin main
   ```

---

## 🚀 Phase 3: Deploy to Vercel

1. **Sign in to Vercel**:
   - Log in to your [Vercel Dashboard](https://vercel.com/).

2. **Import Project**:
   - Click **Add New** -> **Project**.
   - Import your GitHub repository.

3. **Configure Build Settings**:
   - Expand the **Build and Output Settings** section and ensure the following are configured:
     - **Build Command**: `npm run build`
     - **Output Directory**: `.vercel/output`
     - **Install Command**: `npm install` (or `npm ci`)

4. **Set Environment Variables**:
   Expand the **Environment Variables** section and add:
   
   | Key | Value | Notes |
   | :--- | :--- | :--- |
   | `TURSO_DATABASE_URL` | `libsql://edupay-db...` | Your database URL from Turso (Phase 1) |
   | `TURSO_AUTH_TOKEN` | `[your_jwt_auth_token]` | The auth token generated from Turso (Phase 1) |
   | `JWT_SECRET` | `[generate_a_random_secure_key]` | A long random string to sign session JWTs securely |
   | `NODE_ENV` | `production` | Enables production mode optimizations |

5. **Deploy**:
   - Click the **Deploy** button.
   - Vercel will build the project. Nitro will compile the app using the configured Vercel preset and place the deployable assets into `.vercel/output`. Vercel automatically deploys the serverless functions and static client assets from there.

---

## ⚡ Phase 4: Verification & Automatic Database Seeding

EduPay has an **automatic schema initializer** integrated into its startup wrapper (`src/server.ts`).

1. **Automatic Schema Sync**:
   - When the Vercel function spins up for the very first request, it automatically executes the SQL schema initialization inside `src/db/index.ts`.
   - All tables (`institutes`, `admins`, `students`, `transactions`, `notifications`, etc.) are created dynamically if they don't exist.

2. **Automatic Admin Seeding**:
   - If the database is clean (contains 0 admins), it will seed a default administrative account automatically:
     - **Email**: `admin@edupay.com`
     - **Password**: `demo1234`
   - You can log in using these credentials and change the email/password inside the **Settings** menu once logged in.

3. **Verify the URLs**:
   - Student portal: `https://[your-deployment-subdomain].vercel.app/login`
   - Admin portal: `https://[your-deployment-subdomain].vercel.app/admin/login`

---

## 🛠️ Local Development with Production Database (Optional)

If you want to connect your local development environment to the production Turso database:

1. Create a `.env` file in the root of the project:
   ```env
   TURSO_DATABASE_URL="libsql://edupay-db-[username].turso.io"
   TURSO_AUTH_TOKEN="[your_jwt_auth_token]"
   JWT_SECRET="[your_local_secret]"
   ```
2. Restart the dev server (`npm run dev`). It will detect these variables and connect to Turso instead of `local.db`.
