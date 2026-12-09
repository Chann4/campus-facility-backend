const express = require('express');
const pool = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// GET /api/fasilitas - Melihat daftar seluruh fasilitas
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM facilities ORDER BY id DESC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal mengambil data fasilitas.' });
  }
});

// POST /api/fasilitas - Admin menambah fasilitas baru
router.post('/', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  try {
    const { nama, kategori, gedung, lantai, ruangan, kondisi } = req.body;
    const result = await pool.query(
      `INSERT INTO facilities (nama, kategori, gedung, lantai, ruangan, kondisi)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [nama, kategori, gedung, lantai, ruangan, kondisi || 'Baik']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal menambah fasilitas.' });
  }
});

// PUT /api/fasilitas/:id - Admin mengubah data fasilitas
router.put('/:id', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, kategori, gedung, lantai, ruangan, kondisi } = req.body;
    const result = await pool.query(
      `UPDATE facilities
       SET nama = $1, kategori = $2, gedung = $3, lantai = $4, ruangan = $5, kondisi = $6
       WHERE id = $7 RETURNING *`,
      [nama, kategori, gedung, lantai, ruangan, kondisi, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Fasilitas tidak ditemukan.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal memperbarui fasilitas.' });
  }
});

// DELETE /api/fasilitas/:id - Admin menghapus fasilitas
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM facilities WHERE id = $1', [id]);
    res.json({ message: 'Fasilitas berhasil dihapus.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal menghapus fasilitas.' });
  }
});

module.exports = router;