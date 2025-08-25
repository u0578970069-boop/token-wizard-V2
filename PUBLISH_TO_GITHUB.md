# Publishing TokenChat to GitHub

## Quick Setup Steps

1. **Create a new GitHub repository:**
   - Go to [GitHub.com](https://github.com) and click "New repository"
   - Name it `tokenchat` or `token-chat-app`
   - Make it public or private as desired
   - Don't initialize with README (we already have one)

2. **Add your GitHub repository as remote:**
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   ```

3. **Push your code:**
   ```bash
   git push -u origin main
   ```

## Environment Variables for Deployment

When deploying, you'll need these environment variables:

### Required:
- `DATABASE_URL` - PostgreSQL connection string
- `OPENAI_API_KEY` - Your OpenAI API key
- `SESSION_SECRET` - Random string for session encryption

### For Google OAuth:
- `GOOGLE_CLIENT_ID` - From Google Cloud Console
- `GOOGLE_CLIENT_SECRET` - From Google Cloud Console

### For Stripe Payments:
- `STRIPE_SECRET_KEY` - From Stripe Dashboard
- `VITE_STRIPE_PUBLIC_KEY` - Stripe publishable key (for frontend)
- `STRIPE_WEBHOOK_SECRET` - For webhook verification

### For Replit Deployment:
- `REPLIT_DOMAINS` - Automatically set by Replit
- `PORT` - Automatically set by hosting platform

## Deployment Options

### Option 1: Vercel
1. Connect your GitHub repo to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy automatically on every push

### Option 2: Railway
1. Connect GitHub repo to Railway
2. Set environment variables
3. Deploy with automatic builds

### Option 3: DigitalOcean App Platform
1. Create new app from GitHub
2. Configure build settings
3. Set environment variables

## Build Configuration

The app is configured for single-process deployment:
- Frontend builds to `dist/public`
- Backend serves static files from Express
- No separate frontend server needed

## Security Notes

1. **Never commit secrets** - All sensitive data is in environment variables
2. **HTTPS required** - Especially for Google OAuth and Stripe
3. **Database security** - Use connection pooling and SSL
4. **Session security** - Strong session secret required

## Quick Commands Reference

```bash
# Check status
git status

# Add all changes
git add .

# Commit changes
git commit -m "Your commit message"

# Push to GitHub
git push origin main

# Pull latest changes
git pull origin main
```