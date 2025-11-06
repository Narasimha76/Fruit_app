// server.js - very simple backend for beginners
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// create DB pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'fruituser',
  password: process.env.DB_PASSWORD || 'Fruit@123',
  database: process.env.DB_NAME || 'fruitcart',
  port: process.env.DB_PORT || 3306,
  connectionLimit: 5
});

// helpful debug logging for unhandled errors
process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION:', err && err.stack ? err.stack : err);
});
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION:', err && err.stack ? err.stack : err);
});

// small root route
app.get('/', (req, res) => res.send('Backend up. Use /products, /register, /login, /cart'));

// Register: hash password and save user
app.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'Missing fields' });
    const [exists] = await pool.query('SELECT id FROM users WHERE username = ?', [username]);
    if (exists.length) return res.status(400).json({ message: 'User exists' });
    const hash = await bcrypt.hash(password, 8);
    const [result] = await pool.query('INSERT INTO users (username, password_hash) VALUES (?, ?)', [username, hash]);
    res.json({ userId: result.insertId, username });
  } catch (err) {
    console.error('REGISTER ERROR:', err && err.stack ? err.stack : err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Login: check password and return user id (simple token = user id)
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: 'Missing fields' });
    const [rows] = await pool.query('SELECT id, password_hash FROM users WHERE username = ?', [username]);
    if (!rows.length) return res.status(401).json({ message: 'Invalid credentials' });
    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
    res.json({ userId: user.id, username });
  } catch (err) {
    console.error('LOGIN ERROR:', err && err.stack ? err.stack : err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all products
app.get('/products', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name, price FROM products');
    res.json(rows);
  } catch (err) {
    console.error('PRODUCTS ERROR:', err && err.stack ? err.stack : err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get cart for user (userId passed as query param for simplicity)
app.get('/cart', async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) return res.status(400).json([]);
    const [rows] = await pool.query(
      `SELECT ci.id, ci.quantity, p.id AS product_id, p.name, p.price
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = ?`,
      [userId]
    );
    res.json(rows);
  } catch (err) {
    console.error('CART(GET) ERROR:', err && err.stack ? err.stack : err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add item to cart (if exists, increase quantity)
app.post('/cart', async (req, res) => {
  try {
    const { userId, productId } = req.body;
    if (!userId || !productId) return res.status(400).json({ message: 'Missing fields' });
    console.log('/cart POST body =', req.body);
    const [existing] = await pool.query('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?', [userId, productId]);
    if (existing.length) {
      const newQty = existing[0].quantity + 1;
      await pool.query('UPDATE cart_items SET quantity = ? WHERE id = ?', [newQty, existing[0].id]);
      return res.json({ message: 'Updated' });
    }
    await pool.query('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, 1)', [userId, productId]);
    res.json({ message: 'Added' });
  } catch (err) {
    console.error('CART(POST) ERROR:', err && err.stack ? err.stack : err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Remove product from cart
app.post('/cart/remove', async (req, res) => {
  try {
    const { userId, productId } = req.body;
    if (!userId || !productId) return res.status(400).json({ message: 'Missing fields' });
    await pool.query('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?', [userId, productId]);
    res.json({ message: 'Removed' });
  } catch (err) {
    console.error('CART(REMOVE) ERROR:', err && err.stack ? err.stack : err);
    res.status(500).json({ message: 'Server error' });
  }
});


// Health check route — for monitoring, Docker, Kubernetes, etc.
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: new Date() });
});


const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
