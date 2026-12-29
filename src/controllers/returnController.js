const pool = require('../config/db');

// 1. Verifikasi pengembalian alat oleh Admin (Transaksi Atomik)
const verifyReturn = async (req, res) => {
  const { loan_request_id, return_condition, proof_photo_path } = req.body;
  const rawNotes = req.body?.notes ?? req.body?.damage_notes ?? req.body?.damageNotes;
  const normalizedNotes =
    typeof rawNotes === 'string' && rawNotes.trim().length > 0
      ? rawNotes.trim()
      : null;
  const actual_return_date =
    req.body.actual_return_date || new Date().toISOString().slice(0, 10);
  const adminId = req.user.id;

  if (!loan_request_id || !actual_return_date || !return_condition) {
    return res.status(400).json({
      status: 'error',
      message: 'ID pengajuan peminjaman, tanggal kembali aktual, dan kondisi pengembalian wajib diisi.',
    });
  }

  const allowedConditions = ['BAIK', 'RUSAK_RINGAN', 'RUSAK_BERAT', 'HILANG'];
  const normalizedCondition = return_condition.toUpperCase();
  if (!allowedConditions.includes(normalizedCondition)) {
    return res.status(400).json({
      status: 'error',
      message: `Kondisi pengembalian tidak valid. Pilihan: ${allowedConditions.join(', ')}.`,
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const loanRes = await client.query(
      'SELECT * FROM public.loan_requests WHERE id = $1 FOR UPDATE',
      [loan_request_id]
    );

    if (loanRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        status: 'error',
        message: 'Data pengajuan peminjaman tidak ditemukan.',
      });
    }

    const loan = loanRes.rows[0];
    if (loan.status !== 'APPROVED') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        status: 'error',
        message: `Hanya peminjaman berstatus APPROVED yang dapat diverifikasi pengembaliannya (status saat ini: ${loan.status}).`,
      });
    }

    const verificationRes = await client.query(
      `INSERT INTO public.return_verifications
        (loan_request_id, verified_by, actual_return_date, return_condition, notes, proof_photo_path)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *, notes AS damage_notes, loan_request_id AS loan_id`,
      [
        loan_request_id,
        adminId,
        actual_return_date,
        normalizedCondition,
        normalizedNotes,
        proof_photo_path || null,
      ]
    );

    await client.query(
      `UPDATE public.loan_requests SET status = 'RETURNED' WHERE id = $1`,
      [loan_request_id]
    );

    if (normalizedCondition === 'BAIK' || normalizedCondition === 'RUSAK_RINGAN') {
      await client.query(
        'UPDATE public.equipments SET available_stock = available_stock + $1 WHERE id = $2',
        [loan.quantity, loan.equipment_id]
      );
    }

    await client.query('COMMIT');

    return res.status(201).json({
      status: 'success',
      message: 'Pengembalian alat berhasil diverifikasi dan status peminjaman diperbarui menjadi RETURNED.',
      data: verificationRes.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      return res.status(409).json({
        status: 'error',
        message: 'Peminjaman ini sudah pernah diverifikasi pengembaliannya.',
      });
    }
    return res.status(500).json({ status: 'error', message: error.message });
  } finally {
    client.release();
  }
};

// 2. Ambil daftar riwayat verifikasi pengembalian
const getAllReturns = async (req, res) => {
  try {
    let query = `
      SELECT 
        rv.*,
        rv.notes AS damage_notes,
        rv.loan_request_id AS loan_id,
        lr.event_name,
        lr.quantity,
        COALESCE(lr.borrow_date, lr.created_at) AS loan_date,
        lr.return_date AS planned_return_date,
        e.name AS equipment_name,
        e.category AS equipment_category,
        borrower.full_name AS borrower_name,
        verifier.full_name AS verified_by_name
      FROM public.return_verifications rv
      JOIN public.loan_requests lr ON rv.loan_request_id = lr.id
      JOIN public.equipments e ON lr.equipment_id = e.id
      JOIN public.users borrower ON lr.user_id = borrower.id
      JOIN public.users verifier ON rv.verified_by = verifier.id
      WHERE 1=1
    `;
    const values = [];

    if (req.user.role !== 'ADMIN') {
      values.push(req.user.id);
      query += ` AND lr.user_id = $${values.length}`;
    }

    query += ' ORDER BY rv.verified_at DESC';

    const result = await pool.query(query, values);
    return res.status(200).json({
      status: 'success',
      total: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

module.exports = { verifyReturn, getAllReturns };