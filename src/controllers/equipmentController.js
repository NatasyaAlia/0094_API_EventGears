const pool = require('../config/db');

// GET /api/equipments
const getAllEquipments = async (req, res) => {
  try {
    const { search, category } = req.query;
    let query = 'SELECT * FROM equipments WHERE 1=1';
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (name ILIKE $${params.length} OR owner_org ILIKE $${params.length})`;
    }
    if (category && category !== 'Semua') {
      params.push(category);
      query += ` AND category = $${params.length}`;
    }

    query += ' ORDER BY id DESC';
    const result = await pool.query(query, params);

    res.status(200).json({
      status: 'success',
      total: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
};

// GET /api/equipments/:id
const getEquipmentById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM equipments WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Alat tidak ditemukan.' });
    }

    res.status(200).json({
      status: 'success',
      data: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
};

// POST /api/equipments
const createEquipment = async (req, res) => {
  try {
    const { name, category, description, owner_org, pickup_location } = req.body;
    const totalStock = req.body.total_stock ?? req.body.totalStock;
    const availableStock = req.body.available_stock ?? req.body.availableStock ?? totalStock;

    const result = await pool.query(
      `INSERT INTO equipments (name, category, total_stock, available_stock, description, owner_org, pickup_location)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [name, category, totalStock, availableStock, description || null, owner_org || null, pickup_location || null]
    );

    res.status(201).json({
      status: 'success',
      message: 'Alat berhasil ditambahkan.',
      data: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
};

// PUT /api/equipments/:id
const updateEquipment = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, description, owner_org, pickup_location } = req.body;
    const totalStock = req.body.total_stock ?? req.body.totalStock;
    const availableStock = req.body.available_stock ?? req.body.availableStock ?? totalStock;

    const result = await pool.query(
      `UPDATE equipments
       SET name = $1, category = $2, total_stock = $3, available_stock = $4, description = $5, owner_org = $6, pickup_location = $7
       WHERE id = $8 RETURNING *`,
      [name, category, totalStock, availableStock, description || null, owner_org || null, pickup_location || null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Alat tidak ditemukan.' });
    }

    res.status(200).json({
      status: 'success',
      message: 'Alat berhasil diperbarui.',
      data: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
};

// DELETE /api/equipments/:id
const deleteEquipment = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM equipments WHERE id = $1 RETURNING *', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Alat tidak ditemukan.' });
    }

    res.status(200).json({
      status: 'success',
      message: 'Alat berhasil dihapus.',
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
};

module.exports = {
  getAllEquipments,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment,
};