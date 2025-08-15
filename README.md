# TokenChat - Production-Ready Token-Metered AI Chat

A ChatGPT-style web application with transparent token-based pricing, wallet system, and pay-as-you-go model. Built with React, Express.js, PostgreSQL, OpenAI, and Stripe.

## Features

- 🤖 **AI Chat**: ChatGPT-style interface with GPT-4o, GPT-4, and GPT-3.5 Turbo
- 💰 **Token Metering**: Real-time cost calculation and transparent pricing
- 🗜️ **Smart Compression**: Save 20-35% on costs with intelligent message compression
- 💳 **Wallet System**: Prepaid balance with Stripe payments and auto-recharge
- 📊 **Usage Tracking**: Detailed transaction history and usage analytics
- 🔐 **Authentication**: Secure auth with Replit OAuth + email/password
- ⚡ **Real-time Updates**: Live balance updates and cost tracking
- 👨‍💼 **Admin Dashboard**: User management, system stats, and manual adjustments
- 📱 **Responsive Design**: Works on desktop, tablet, and mobile

## Architecture

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Shadcn/ui
- **Backend**: Express.js + TypeScript + OpenAI SDK + Stripe SDK
- **Database**: PostgreSQL + Drizzle ORM + Alembic migrations
- **Auth**: Replit OAuth with session management
- **Payments**: Stripe for credit card processing
- **AI**: OpenAI GPT models with tiktoken for accurate metering
- **Deployment**: Single process suitable for Replit

## Quick Start

### 1. Environment Setup

Create a `.env` file with the following variables:

```env
# Database (Neon, Supabase, or any PostgreSQL)
DATABASE_URL=postgresql://user:pass@host:port/db

# OpenAI API
OPENAI_API_KEY=sk-your-openai-key

# Stripe (get from https://dashboard.stripe.com/apikeys)
STRIPE_SECRET_KEY=sk_test_your-stripe-secret
STRIPE_WEBHOOK_SECRET=whsec_your-webhook-secret
VITE_STRIPE_PUBLIC_KEY=pk_test_your-stripe-public

# Replit Auth (automatically set in Replit environment)
REPL_ID=your-repl-id
REPLIT_DOMAINS=your-domain.replit.dev
SESSION_SECRET=your-session-secret

# Application
APP_BASE_URL=https://your-domain.replit.dev
