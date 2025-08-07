# LinkBoost

A platform for paid link promotion where workers earn based on the engagement their shared links generate.

## Overview

LinkBoost connects businesses who need promotional services with workers who can share and promote links. Workers are compensated based on the actual engagement and traffic their promotional efforts generate.

## Features

- **For Customers:**
  - Create promotional campaigns
  - Set budgets and payment terms
  - Track real-time analytics
  - Pay only for actual engagement

- **For Workers:**
  - Browse available campaigns
  - Share unique tracking links
  - Earn based on link performance
  - Real-time earnings dashboard

## Tech Stack

- **Backend:** Node.js, Express, PostgreSQL, Sequelize ORM
- **Frontend:** React, Material-UI, React Router
- **Authentication:** JWT
- **Payments:** PayPal integration
- **Tracking:** Custom link tracking with analytics

## Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## Getting Started

### Quick Start

1. Clone the repository:
   ```bash
   git clone https://github.com/pselamy/linkboost.git
   cd linkboost
   ```

2. Install dependencies:
   ```bash
   npm run install:all
   ```

3. Set up environment variables:
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your database credentials and API keys
   ```

4. Set up the database:
   ```bash
   createdb linkboost
   ```

5. Start the development servers:
   ```bash
   cd .. # back to root directory
   npm run dev
   ```

   This will start:
   - Backend API on http://localhost:3001
   - Frontend on http://localhost:3000

### Manual Setup

If you prefer to run backend and frontend separately:

```bash
# Terminal 1 - Backend
cd backend
npm install
npm run dev

# Terminal 2 - Frontend  
cd frontend
npm install
npm start
```

## Environment Variables

Create a `.env` file in the backend directory with:

```env
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/linkboost

# Server
PORT=3001
NODE_ENV=development

# JWT
JWT_SECRET=your-secret-key-here
JWT_EXPIRES_IN=7d

# PayPal
PAYPAL_MODE=sandbox
PAYPAL_CLIENT_ID=your-paypal-client-id
PAYPAL_CLIENT_SECRET=your-paypal-client-secret

# App
FRONTEND_URL=http://localhost:3000
BASE_URL=http://localhost:3001
```

## License

MIT