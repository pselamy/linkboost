#!/bin/bash

echo "🚀 LinkBoost Quick Start"
echo "========================"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install Node.js first."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo "❌ PostgreSQL is not installed."
    echo "   Please install PostgreSQL first:"
    echo "   - Ubuntu/Debian: sudo apt install postgresql"
    echo "   - macOS: brew install postgresql"
    exit 1
fi

# Start PostgreSQL if not running
echo "📊 Checking PostgreSQL..."
if ! pg_isready -h localhost -p 5432 > /dev/null 2>&1; then
    echo "   Starting PostgreSQL..."
    if [[ "$OSTYPE" == "darwin"* ]]; then
        brew services start postgresql 2>/dev/null || echo "   Please start PostgreSQL manually"
    else
        sudo service postgresql start 2>/dev/null || echo "   Please start PostgreSQL manually"
    fi
    sleep 2
fi

# Create database
echo "📊 Setting up database..."
createdb linkboost 2>/dev/null && echo "   Created database 'linkboost'" || echo "   Database already exists"

# Install dependencies
echo "📦 Installing dependencies (this may take a few minutes)..."
cd backend && npm install --silent
cd ../frontend && npm install --silent
cd ..

# Create .env file with defaults
if [ ! -f backend/.env ]; then
    echo "🔧 Creating environment configuration..."
    cat > backend/.env << EOL
DATABASE_URL=postgresql://localhost:5432/linkboost
PORT=3001
NODE_ENV=development
JWT_SECRET=dev-secret-key-change-in-production
JWT_EXPIRES_IN=7d
PAYPAL_MODE=sandbox
PAYPAL_CLIENT_ID=test-client-id
PAYPAL_CLIENT_SECRET=test-client-secret
FRONTEND_URL=http://localhost:3000
BASE_URL=http://localhost:3001
EOL
    echo "   Created backend/.env with default values"
fi

echo ""
echo "✅ Setup complete! Starting servers..."
echo ""
echo "🌐 OPEN THIS IN CHROME: http://localhost:3000"
echo ""
echo "📝 Quick Start Guide:"
echo "   1. Click 'Sign Up' to create an account"
echo "   2. Choose 'Customer' to create campaigns"
echo "   3. Choose 'Worker' to earn by sharing links"
echo ""
echo "Press Ctrl+C to stop the servers"
echo "=================================="
echo ""

# Start servers
./start-dev.sh