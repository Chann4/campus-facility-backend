const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Pastikan folder uploads otomatis dibuat jika belum ada
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Mengatur tempat simpan dan nama unik file foto
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `laporan-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

// Menyaring agar hanya format JPG, JPEG, atau PNG yang diterima
const fileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Format file tidak didukung! Hanya boleh JPG, JPEG, atau PNG.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // Maksimal ukuran foto 5 MB
});

module.exports = upload;