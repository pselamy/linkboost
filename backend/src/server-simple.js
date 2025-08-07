const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = 3001;

app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());

// Mock user data
const users = [
  { id: '1', email: 'demo@example.com', password: 'demo123', name: 'Demo User', role: 'customer', walletBalance: 100 }
];

// Auth routes
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  
  if (user && password === 'demo123') {
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, 'secret', { expiresIn: '7d' });
    const { password: _, ...userWithoutPassword } = user;
    res.json({ user: userWithoutPassword, token });
  } else {
    res.status(401).json({ message: 'Invalid credentials' });
  }
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role } = req.body;
  const newUser = {
    id: String(users.length + 1),
    name,
    email,
    password,
    role,
    walletBalance: 0
  };
  users.push(newUser);
  
  const token = jwt.sign({ id: newUser.id, email: newUser.email, role: newUser.role }, 'secret', { expiresIn: '7d' });
  const { password: _, ...userWithoutPassword } = newUser;
  res.json({ user: userWithoutPassword, token });
});

app.get('/api/auth/me', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'No token' });
  
  try {
    const decoded = jwt.verify(token, 'secret');
    const user = users.find(u => u.id === decoded.id);
    if (user) {
      const { password: _, ...userWithoutPassword } = user;
      res.json({ user: userWithoutPassword });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch {
    res.status(401).json({ message: 'Invalid token' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Catch all
app.get('*', (req, res) => {
  res.json({ message: 'LinkBoost API' });
});

app.listen(PORT, () => {
  console.log(`Simple backend running on http://localhost:${PORT}`);
});