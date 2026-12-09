const express = require('express');
const pool = require('../config/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

// GET /api/laporan - Mengambil semua laporan beserta daftar komentarnya
router.get('/', authenticateToken, async (req, res) => {
  try {
    const reportsRes = await pool.query(`
      SELECT id, user_id, pelapor, judul, kategori, kampus, gedung, lantai, ruangan,
             deskripsi, foto_url, status, TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal, rating
      FROM reports
      ORDER BY id DESC
    `);

    const commentsRes = await pool.query(`
      SELECT id, report_id, pengirim, role, isi, waktu
      FROM comments
      ORDER BY id ASC
    `);

    const commentsByReport = {};
    for (const c of commentsRes.rows) {
      if (!commentsByReport[c.report_id]) commentsByReport[c.report_id] = [];
      commentsByReport[c.report_id].push(c);
    }

    const fullReports = reportsRes.rows.map((r) => ({
      ...r,
      komentar: commentsByReport[r.id] || [],
    }));

    res.json(fullReports);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal mengambil data laporan.' });
  }
});

// POST /api/laporan - Membuat laporan baru lengkap dengan upload foto
router.post('/', authenticateToken, upload.single('foto'), async (req, res) => {
  try {
    const { judul, kategori, kampus, gedung, lantai, ruangan, deskripsi } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: 'Foto bukti kerusakan wajib diunggah (JPG/JPEG/PNG).' });
    }

    // Membentuk alamat URL foto agar langsung bisa tampil di Frontend
    const fotoUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

    const result = await pool.query(
      `INSERT INTO reports (user_id, pelapor, judul, kategori, kampus, gedung, lantai, ruangan, deskripsi, foto_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'Menunggu')
       RETURNING id, user_id, pelapor, judul, kategori, kampus, gedung, lantai, ruangan,
                 deskripsi, foto_url, status, TO_CHAR(tanggal, 'YYYY-MM-DD') AS tanggal, rating`,
      [req.user.id, req.user.nama, judul, kategori, kampus, gedung, lantai, ruangan, deskripsi, fotoUrl]
    );

    const newReport = { ...result.rows[0], komentar: [] };
    res.status(201).json(newReport);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message || 'Gagal menyimpan laporan baru.' });
  }
});

// PATCH /api/laporan/:id/status - Petugas/Admin mengubah status & memicu notifikasi otomatis
router.patch('/:id/status', authenticateToken, authorizeRoles('Petugas', 'Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowedStatus = ['Menunggu', 'Diproses', 'Selesai', 'Ditolak'];

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({ message: 'Status laporan tidak valid.' });
    }

    const result = await pool.query(
      'UPDATE reports SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Laporan tidak ditemukan.' });
    }

    const updated = result.rows[0];
    const waktu = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const pesan = `Status laporan "${updated.judul}" diperbarui menjadi ${status}.`;

    const notifRes = await pool.query(
      'INSERT INTO notifications (pesan, waktu) VALUES ($1, $2) RETURNING *',
      [pesan, waktu]
    );

    res.json({ report: updated, notification: notifRes.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal memperbarui status laporan.' });
  }
});

// DELETE /api/laporan/:id - Menghapus laporan (Admin atau Pelapor jika status masih Menunggu)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const check = await pool.query('SELECT * FROM reports WHERE id = $1', [id]);

    if (check.rows.length === 0) {
      return res.status(404).json({ message: 'Laporan tidak ditemukan.' });
    }

    const report = check.rows[0];
    const isAdmin = req.user.role === 'Admin';
    const isOwnerWaiting = req.user.role === 'Pelapor' && report.pelapor === req.user.nama && report.status === 'Menunggu';

    if (!isAdmin && !isOwnerWaiting) {
      return res.status(403).json({ message: 'Anda tidak memiliki izin menghapus laporan ini.' });
    }

    await pool.query('DELETE FROM reports WHERE id = $1', [id]);
    res.json({ message: 'Laporan berhasil dihapus.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal menghapus laporan.' });
  }
});

// POST /api/laporan/:id/komentar - Menambahkan komentar pada laporan
router.post('/:id/komentar', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { isi } = req.body;

    if (!isi || !isi.trim()) {
      return res.status(400).json({ message: 'Isi komentar tidak boleh kosong.' });
    }

    const waktu = new Date().toLocaleString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    const result = await pool.query(
      `INSERT INTO comments (report_id, user_id, pengirim, role, isi, waktu)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, report_id, pengirim, role, isi, waktu`,
      [id, req.user.id, req.user.nama, req.user.role, isi.trim(), waktu]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal mengirim komentar.' });
  }
});

// POST /api/laporan/:id/rating - Pelapor memberi rating 1-5 jika status Selesai
router.post('/:id/rating', authenticateToken, authorizeRoles('Pelapor'), async (req, res) => {
  try {
    const { id } = req.params;
    const { rating } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating harus bernilai 1 sampai 5.' });
    }

    const result = await pool.query(
      "UPDATE reports SET rating = $1 WHERE id = $2 AND status = 'Selesai' RETURNING *",
      [rating, id]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ message: 'Rating hanya bisa diberikan pada laporan berstatus Selesai.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Gagal menyimpan rating.' });
  }
});

module.exports = router;