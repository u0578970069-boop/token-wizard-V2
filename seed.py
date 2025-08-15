#!/usr/bin/env python3
"""
Seed script for TokenChat application.
Creates a test user and adds $10 credit to their wallet.
"""

import os
import sys
import asyncpg
import asyncio
import uuid
from datetime import datetime

# Database connection
DATABASE_URL = os.getenv('DATABASE_URL')
if not DATABASE_URL:
    print("ERROR: DATABASE_URL environment variable not set")
    sys.exit(1)

async def create_test_user():
    """Create a test user and initialize their wallet with $10 credit."""
    
    try:
        # Connect to database
        conn = await asyncpg.connect(DATABASE_URL)
        
        # Test user data
        user_id = str(uuid.uuid4())
        user_email = "test@example.com"
        user_first_name = "Test"
        user_last_name = "User"
        now = datetime.utcnow()
        
        print(f"Creating test user: {user_email}")
        
        # Insert test user
        await conn.execute("""
            INSERT INTO users (id, email, first_name, last_name, email_verified, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT (id) DO UPDATE SET
                email = EXCLUDED.email,
                first_name = EXCLUDED.first_name,
                last_name = EXCLUDED.last_name,
                updated_at = EXCLUDED.updated_at
        """, user_id, user_email, user_first_name, user_last_name, True, now, now)
        
        print("✓ Test user created/updated")
        
        # Create wallet
        await conn.execute("""
            INSERT INTO wallets (user_id, balance_minor, created_at, updated_at)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (user_id) DO UPDATE SET
                balance_minor = EXCLUDED.balance_minor,
                updated_at = EXCLUDED.updated_at
        """, user_id, 1000, now, now)  # $10.00 in cents
        
        print("✓ Wallet created/updated with $10.00 balance")
        
        # Add ledger entry for initial credit
        ledger_entry_id = str(uuid.uuid4())
        await conn.execute("""
            INSERT INTO ledger_entries (id, user_id, type, amount_minor, method, metadata_json, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
        """, ledger_entry_id, user_id, 'credit', 1000, 'adjustment', 
        '{"reason": "Initial seed credit", "source": "seed_script"}', now)
        
        print("✓ Ledger entry created for initial credit")
        
        # Create a sample conversation
        conversation_id = str(uuid.uuid4())
        await conn.execute("""
            INSERT INTO conversations (id, user_id, title, created_at)
            VALUES ($1, $2, $3, $4)
        """, conversation_id, user_id, "Welcome to TokenChat!", now)
        
        print("✓ Sample conversation created")
        
        # Add welcome messages
        user_message_id = str(uuid.uuid4())
        await conn.execute("""
            INSERT INTO messages (id, conversation_id, role, content_json, model, temperature, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
        """, user_message_id, conversation_id, 'user', 
        '{"content": "Hello! How does token-based pricing work?"}',
        'gpt-4o', 0.7, now)
        
        assistant_message_id = str(uuid.uuid4())
        await conn.execute("""
            INSERT INTO messages (id, conversation_id, role, content_json, model, temperature, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
        """, assistant_message_id, conversation_id, 'assistant',
        '{"content": "Welcome to TokenChat! Our token-based pricing system charges you only for what you use. Each conversation costs tokens based on:\n\n• Input tokens (your message)\n• Output tokens (my response)\n• Model selected (GPT-4o, GPT-4, etc.)\n\nYou can:\n✓ See costs before sending\n✓ Use compression to save 20-35%\n✓ Set up auto-recharge\n✓ Track all usage in real-time\n\nYour current balance is $10.00. Happy chatting!"}',
        'gpt-4o', 0.7, now)
        
        print("✓ Welcome messages created")
        
        # Add usage sample for the assistant message
        usage_sample_id = str(uuid.uuid4())
        await conn.execute("""
            INSERT INTO usage_samples (id, message_id, prompt_tokens, completion_tokens, cost_minor, created_at)
            VALUES ($1, $2, $3, $4, $5, $6)
        """, usage_sample_id, assistant_message_id, 45, 142, 25, now)  # ~$0.25
        
        print("✓ Usage sample created")
        
        # Add debit ledger entry for the welcome message
        debit_entry_id = str(uuid.uuid4())
        await conn.execute("""
            INSERT INTO ledger_entries (id, user_id, type, amount_minor, method, reference_id, metadata_json, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        """, debit_entry_id, user_id, 'debit', 25, 'chat', conversation_id,
        '{"messageId": "' + assistant_message_id + '", "model": "gpt-4o", "tokens": {"promptTokens": 45, "completionTokens": 142}}',
        now)
        
        print("✓ Debit ledger entry created for welcome message")
        
        # Update wallet balance to reflect the debit
        await conn.execute("""
            UPDATE wallets 
            SET balance_minor = 975, updated_at = $2
            WHERE user_id = $1
        """, user_id, now)
        
        print("✓ Wallet balance updated to $9.75")
        
        await conn.close()
        
        print("\n🎉 Seed complete!")
        print(f"Test user created: {user_email}")
        print(f"User ID: {user_id}")
        print("Initial balance: $10.00")
        print("Balance after welcome: $9.75")
        print("\nYou can now:")
        print("1. Run the application")
        print("2. Log in with Replit Auth")
        print("3. Or manually upsert this user via the auth system")
        
        return user_id
        
    except Exception as e:
        print(f"ERROR: {e}")
        sys.exit(1)

async def verify_database():
    """Verify that all required tables exist."""
    
    try:
        conn = await asyncpg.connect(DATABASE_URL)
        
        tables = [
            'users', 'wallets', 'ledger_entries', 'payments', 
            'conversations', 'messages', 'usage_samples', 'admin_audit', 'sessions'
        ]
        
        print("Checking database tables...")
        
        for table in tables:
            result = await conn.fetchrow("""
                SELECT EXISTS (
                    SELECT FROM information_schema.tables 
                    WHERE table_name = $1
                )
            """, table)
            
            if result['exists']:
                print(f"✓ Table '{table}' exists")
            else:
                print(f"✗ Table '{table}' missing")
                print("\nPlease run database migrations first:")
                print("npm run db:push")
                await conn.close()
                sys.exit(1)
        
        await conn.close()
        print("✓ All required tables exist\n")
        
    except Exception as e:
        print(f"ERROR checking database: {e}")
        print("\nPlease ensure:")
        print("1. Database is running")
        print("2. DATABASE_URL is correct")
        print("3. Run migrations: npm run db:push")
        sys.exit(1)

async def main():
    """Main function."""
    print("TokenChat Database Seeder")
    print("=" * 30)
    
    # Verify database first
    await verify_database()
    
    # Create test user
    user_id = await create_test_user()
    
    print("\n" + "=" * 50)
    print("NEXT STEPS:")
    print("1. Start the application: npm run dev")
    print("2. Navigate to the application URL")
    print("3. Sign in with Replit Auth")
    print("4. The system will create/link your auth user")
    print("5. Or test with the seeded test user data")
    print("=" * 50)

if __name__ == "__main__":
    asyncio.run(main())
