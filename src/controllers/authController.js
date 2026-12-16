const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const generateTokens = (user) => {
  const payload = { id: user.id, email: user.email, role: user.role };
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

const register = async (req, res) => {
  const { email, password, full_name, role, admin_code } = req.body;

  if (!email || !password || !full_name) {
    return res.status(400).json({
      status: 'error',
      message: 'Email, password, dan nama lengkap wajib diisi.',
    });
  }

  const userRole = role === 'ADMIN' ? 'ADMIN' : 'USER';
  if (userRole === 'ADMIN' && admin_code !== process.env.ADMIN_REGISTRATION_CODE) {
    return res.status(403).json({
      status: 'error',
      message: 'Kode registrasi Admin tidak valid.',
    });
  }

  try {
    const existing = await pool.query('SELECT id FROM public.users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Email sudah terdaftar.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO public.users (email, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, full_name, role, created_at`,
      [email, passwordHash, full_name, userRole]
    );

    const newUser = result.rows[0];
    const tokens = generateTokens(newUser);

    return res.status(201).json({
      status: 'success',
      message: 'Registrasi berhasil.',
      data: { user: newUser, ...tokens },
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      status: 'error',
      message: 'Email dan password wajib diisi.',
    });
  }

  try {
    const result = await pool.query('SELECT * FROM public.users WHERE email = $1', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({
        status: 'error',
        message: 'Email atau password salah.',
      });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        status: 'error',
        message: 'Email atau password salah.',
      });
    }

    const tokens = generateTokens(user);
    return res.status(200).json({
      status: 'success',
      message: 'Login berhasil.',
      data: {
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
        },
        ...tokens,
      },
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

const getProfile = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, full_name, role, created_at FROM public.users WHERE id = $1',
      [req.user.id]
    );
    return res.status(200).json({ status: 'success', data: result.rows[0] });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

module.exports = { register, login, getProfile };