# TokenChat - Production-Ready Token-Metered AI Chat

## Overview

TokenChat is a production-ready ChatGPT-style web application that implements a transparent pay-as-you-go model using token-based pricing. Users can chat with various OpenAI models (GPT-4o, GPT-4, GPT-3.5 Turbo) while seeing real-time cost calculations. The application includes a prepaid wallet system powered by Stripe, intelligent message compression to save costs, and comprehensive usage tracking. It's designed as a single-process application suitable for deployment on Replit.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Full-Stack Architecture
The application uses a monolithic architecture with clear separation between frontend and backend code, all running in a single process for Replit compatibility. The frontend is built with React/TypeScript/Vite and served as static files by the Express backend, eliminating the need for multiple processes.

### Frontend Architecture
- **Framework**: React with TypeScript, built using Vite
- **UI Library**: Tailwind CSS with Shadcn/ui component library for consistent design
- **State Management**: TanStack Query for server state management and caching
- **Routing**: Wouter for lightweight client-side routing
- **Build Process**: Vite builds to `dist/public` and is served by Express StaticFiles

### Backend Architecture
- **Runtime**: Node.js with Express.js and TypeScript
- **API Design**: RESTful endpoints organized by feature (auth, chat, wallet, admin)
- **Authentication**: Replit OAuth integration with session-based auth using connect-pg-simple
- **Request Processing**: Real-time streaming for chat responses with token metering
- **Middleware**: CORS, JSON parsing, error handling, and request logging

### Database Architecture
- **Database**: PostgreSQL (via Neon or other managed providers)
- **ORM**: Drizzle ORM with TypeScript schema definitions
- **Migrations**: Drizzle Kit for schema management
- **Connection**: Neon serverless driver with WebSocket support
- **Schema**: Normalized tables for users, wallets, ledger entries, payments, conversations, messages, and usage tracking

### Authentication & Authorization
- **Primary Auth**: Replit OAuth (automatically configured in Replit environment)
- **Session Management**: PostgreSQL-backed sessions with connect-pg-simple
- **Security**: HTTP-only cookies with CSRF protection
- **Authorization**: Route-level protection with middleware

### Payment Processing
- **Payment Service Provider**: Stripe integration with webhook support
- **Wallet System**: Prepaid balance model with real-time deductions
- **Auto-recharge**: Configurable automatic top-ups when balance falls below threshold
- **Ledger**: Double-entry accounting system for all financial transactions

### AI Integration
- **Provider**: OpenAI API with official SDK
- **Models**: Support for GPT-4o, GPT-4, GPT-3.5 Turbo with configurable parameters
- **Token Counting**: tiktoken library for accurate token estimation and cost calculation
- **Streaming**: Real-time response streaming with usage tracking

### Message Compression
- **Architecture**: Pluggable compression service with multiple modes (aggressive, balanced, lossless, off)
- **Implementation**: Smart compression with guardrails to prevent over-compression of short messages
- **Cost Optimization**: Configurable compression ratios to reduce token usage by 10-35%
- **Monitoring**: Compression statistics tracking for optimization

### Admin Features
- **Dashboard**: Read-only admin APIs with user management capabilities
- **Manual Adjustments**: Credit/debit operations with reason tracking
- **Audit Trail**: Complete audit logging for all admin actions
- **User Management**: Search and filter users, view usage patterns

### Configuration Management
- **Pricing**: JSON-based model pricing configuration with versioning
- **Environment**: Environment variable-based configuration for all services
- **Model Settings**: Centralized configuration for AI model parameters and pricing

## External Dependencies

### Core Services
- **PostgreSQL Database**: Neon, Supabase, or any managed PostgreSQL provider (via DATABASE_URL)
- **OpenAI API**: GPT model access and token usage tracking (OPENAI_API_KEY required)
- **Stripe**: Payment processing, webhooks, and subscription management (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET)

### Authentication
- **Replit OAuth**: Automatic authentication in Replit environment (REPL_ID, REPLIT_DOMAINS auto-configured)
- **Session Storage**: PostgreSQL-based session management with connect-pg-simple

### Development Tools
- **tiktoken**: OpenAI's official tokenization library for accurate cost calculation
- **Drizzle**: Modern TypeScript ORM with excellent developer experience
- **Vite**: Fast build tool with HMR for development workflow

### UI Dependencies
- **Radix UI**: Headless component library for accessibility and behavior
- **Tailwind CSS**: Utility-first CSS framework for consistent styling
- **Lucide Icons**: Comprehensive icon library for UI elements

### Optional Services
- **Redis**: Mentioned for rate limiting and caching (not currently implemented but architecture supports it)
- **Upstash**: Could be used for Redis hosting in serverless environments