const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const router = express.Router();

// POST /api/register - Mendaftarkan akun baru
router.post('/register', async (req, res) => {
  try {
    const { nama, email, password, role } = req.body;

    if (!nama || !email || !password) {
      return res.status(400).json({ message: 'Nama, email, dan password wajib diisi.' });
    }

    const emailClean = email.trim().toLowerCase();
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [emailClean]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ message: 'Email sudah terdaftar!' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const validRole = ['Pelapor', 'Petugas', 'Admin'].includes(role) ? role : 'Pelapor';

    const result = await pool.query(
      'INSERT INTO users (nama, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, nama, email, role',
      [nama.trim(), emailClean, hashedPassword, validRole]
    );

    const user = result.rows[0];
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ user, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan pada server saat mendaftar.' });
  }
});

// POST /api/login - Masuk ke aplikasi
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const emailClean = (email || '').trim().toLowerCase();

    const result = await pool.query('SELECT * FROM users WHERE email = $1', [emailClean]);
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Email atau password salah!' });
    }

    const foundUser = result.rows[0];
    const isMatch = await bcrypt.compare(password, foundUser.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Email atau password salah!' });
    }

    const user = {
      id: foundUser.id,
      nama: foundUser.nama,
      email: foundUser.email,
      role: foundUser.role,
    };

    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ user, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Terjadi kesalahan pada server saat login.' });
  }
});

module.exports = router;