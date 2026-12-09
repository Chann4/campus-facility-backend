const express = require('express');
const pool = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/notifikasi - Mengambil notifikasi yang belum dibaca
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, pesan, waktu FROM notifications WHERE is_read = FALSE ORDER BY id DESC LIMIT 20'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal mengambil notifikasi.' });
  }
});

// PATCH /api/notifikasi/read - Menandai semua notifikasi sudah dibaca
router.patch('/read', authenticateToken, async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET is_read = TRUE WHERE is_read = FALSE');
    res.json({ message: 'Semua notifikasi ditandai sudah dibaca.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal memperbarui notifikasi.' });
  }
});

module.exports = router;