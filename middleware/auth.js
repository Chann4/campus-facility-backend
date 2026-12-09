const jwt = require('jsonwebtoken');

// Mengecek apakah pengguna sudah login (membawa kartu akses / token)
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Akses ditolak. Silakan login terlebih dahulu.' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Sesi login tidak valid atau sudah habis.' });
    }
    req.user = user; // menyimpan data { id, nama, email, role }
    next();
  });
}

// Mengecek apakah role pengguna sesuai izin (misal hanya Admin atau Petugas)
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Maaf, peran akun Anda tidak memiliki izin untuk aksi ini.' });
    }
    next();
  };
}

module.exports = { authenticateToken, authorizeRoles };