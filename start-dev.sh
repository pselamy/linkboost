#!/bin/bash

# LinkBoost Development Start Script

echo "🚀 Starting LinkBoost Development Environment..."

# Check if PostgreSQL is running
if ! pg_isready -h localhost -p 5432 > /dev/null 2>&1; then
    echo "⚠️  PostgreSQL is not running. Please start PostgreSQL first."
    echo "   On Ubuntu/Debian: sudo service postgresql start"
    echo "   On macOS with Homebrew: brew services start postgresql"
    exit 1
fi

# Create database if it doesn't exist
echo "📊 Setting up database..."
createdb linkboost 2>/dev/null || echo "Database 'linkboost' already exists"

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd backend
npm install

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "🔧 Creating backend .env file..."
    cp .env.example .env
    echo "⚠️  Please update backend/.env with your database credentials and API keys"
fi

# Install frontend dependencies
echo "📦 Installing frontend dependencies..."
cd ../frontend
npm install

# Start both servers
echo "🎯 Starting servers..."
echo "   Backend: http://localhost:3001"
echo "   Frontend: http://localhost:3000"
echo ""

# Start backend and frontend in parallel
cd ../backend && npm run dev &
BACKEND_PID=$!

cd ../frontend && npm start &
FRONTEND_PID=$!

# Function to kill both processes on exit
cleanup() {
    echo -e "\n🛑 Shutting down servers..."
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    exit
}

# Set up trap to cleanup on Ctrl+C
trap cleanup INT

echo "✅ LinkBoost is running!"
echo "   Open http://localhost:3000 in your browser"
echo "   Press Ctrl+C to stop all servers"

# Wait for both processes
wait