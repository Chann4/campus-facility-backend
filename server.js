const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const pool = require('./config/db');
const authRoutes = require('./routes/auth');
const laporanRoutes = require('./routes/laporan');
const fasilitasRoutes = require('./routes/fasilitas');
const notifikasiRoutes = require('./routes/notifikasi');

const app = express();
app.set('trust proxy', 1); // Agar alamat foto HTTPS benar saat sudah online

// Izinkan Frontend lokal dan Vercel mengakses Backend ini
const allowedOrigins = [
  'http://localhost:5173',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true); // Fleksibel untuk preview link Vercel
      }
    },
  })
);

app.use(express.json());

// Membuka akses folder uploads agar foto kerusakan bisa ditampilkan di browser
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Cek apakah server hidup
app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'API Campus Service & Facility Management berjalan lancar!' });
});

// Daftarkan semua rute API
app.use('/api', authRoutes);
app.use('/api/laporan', laporanRoutes);
app.use('/api/fasilitas', fasilitasRoutes);
app.use('/api/notifikasi', notifikasiRoutes);

// Fungsi otomatis mengisi 3 akun demo ke database jika tabel users masih kosong
async function seedDemoUsers() {
  try {
    const check = await pool.query('SELECT COUNT(*) FROM users');
    if (parseInt(check.rows[0].count, 10) === 0) {
      const hashed = await bcrypt.hash('123', 10);
      await pool.query(
        `INSERT INTO users (nama, email, password, role) VALUES
         ('Syandana', 'syandana@uinjkt.ac.id', $1, 'Pelapor'),
         ('Pak Rudi (Teknisi)', 'petugas@uinjkt.ac.id', $1, 'Petugas'),
         ('Admin FST', 'admin@uinjkt.ac.id', $1, 'Admin')`,
        [hashed]
      );
      console.log('Akun demo bawaan (Pelapor, Petugas, Admin) berhasil dibuat di database!');
    }
  } catch (err) {
    console.error('Gagal mengecek akun demo:', err.message);
  }
}

const PORT = process.env.PORT || 8000;
app.listen(PORT, async () => {
  console.log(`Server Backend berjalan di http://localhost:${PORT}`);
  await seedDemoUsers();
});