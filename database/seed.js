const bcrypt = require('bcrypt');
const pool = require('../src/config/db');
require('dotenv').config();

const seedDatabase = async () => {
  try {
    console.log('Memulai seeding data awal EventGears...');

    const adminPassword = await bcrypt.hash('admin123', 10);
    const userPassword = await bcrypt.hash('panitia123', 10);

    // 1. Seed Users (Admin Logistik & Panitia Acara)
    await pool.query(
      `INSERT INTO public.users (email, password_hash, full_name, role)
       VALUES 
         ('admin@eventgears.id', $1, 'Admin Logistik Kampus', 'ADMIN'),
         ('natasya@eventgears.id', $2, 'Nur Natasya Alia', 'USER')
       ON CONFLICT (email) DO NOTHING`,
      [adminPassword, userPassword]
    );

    // 2. Seed Equipments (Katalog Peralatan Event)
    const existingEquip = await pool.query('SELECT COUNT(*) FROM public.equipments');
    if (parseInt(existingEquip.rows[0].count, 10) === 0) {
      await pool.query(
        `INSERT INTO public.equipments (name, category, description, total_stock, available_stock, condition)
         VALUES 
           ('Sound System Portable 15 Inch', 'Audio', 'Speaker aktif portable lengkap dengan 2 mic wireless dan stand tripod', 4, 4, 'BAIK'),
           ('Proyektor Epson EB-X500', 'Visual', 'Proyektor XGA 3600 lumens lengkap dengan kabel HDMI 10m dan remote', 3, 3, 'BAIK'),
           ('Handy Talky (HT) Baofeng UV-5R', 'Komunikasi', 'Set komunikasi panitia lapangan lengkap dengan charger dock dan earpiece', 15, 15, 'BAIK'),
           ('Layar Proyektor Tripod 70 Inch', 'Visual', 'Screen proyektor lipat portabel ukuran 178 x 178 cm', 3, 3, 'BAIK'),
           ('Lighting Par LED RGBW 54x3W', 'Pencahayaan', 'Lampu panggung DMX512 untuk acara seminar dan pentas seni', 6, 6, 'BAIK'),
           ('Kamera Mirrorless Sony A6400', 'Dokumentasi', 'Kit lensa 16-50mm, 2 baterai cadangan, SD Card 64GB, dan tas kamera', 2, 2, 'BAIK')`
      );
    }

    console.log('Seeding selesai! Akun siap pakai:');
    console.log('- Admin  : admin@eventgears.id / admin123');
    console.log('- Panitia: natasya@eventgears.id / panitia123');
  } catch (error) {
    console.error('Gagal melakukan seeding:', error.message);
  } finally {
    await pool.end();
  }
};

seedDatabase();