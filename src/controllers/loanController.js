const pool = require('../config/db');

// 1. Ajukan peminjaman alat (USER)
const createLoanRequest = async (req, res) => {
  const equipment_id = req.body.equipment_id ?? req.body.equipmentId;
  const event_name = req.body.event_name ?? req.body.eventName ?? req.body.purpose;
  const quantity = Number(req.body.quantity);
  const borrow_date = req.body.borrow_date ?? req.body.borrowDate ?? req.body.loan_date ?? req.body.loanDate;
  const return_date = req.body.return_date ?? req.body.returnDate;
  const permit_file_path = req.body.permit_file_path ?? req.body.permitFilePath ?? null;
  const userId = req.user.id;

  if (!equipment_id || !event_name || !quantity || !borrow_date || !return_date) {
    return res.status(400).json({
      status: 'error',
      message: 'Alat, nama acara, jumlah pinjam, tanggal pinjam, dan tanggal kembali wajib diisi.',
    });
  }

  if (quantity <= 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Jumlah pinjam minimal 1 unit.',
    });
  }

  if (new Date(return_date) < new Date(borrow_date)) {
    return res.status(400).json({
      status: 'error',
      message: 'Tanggal kembali tidak boleh lebih awal dari tanggal pinjam.',
    });
  }

  try {
    const equipResult = await pool.query(
      'SELECT id, name, available_stock FROM public.equipments WHERE id = $1',
      [equipment_id]
    );

    if (equipResult.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Alat yang dipilih tidak ditemukan.',
      });
    }

    const equipment = equipResult.rows[0];
    if (equipment.available_stock < quantity) {
      return res.status(400).json({
        status: 'error',
        message: `Stok tersedia (${equipment.available_stock}) tidak mencukupi jumlah permintaan (${quantity}).`,
      });
    }

    const result = await pool.query(
      `INSERT INTO public.loan_requests (user_id, equipment_id, event_name, quantity, borrow_date, return_date, permit_file_path, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING')
       RETURNING *`,
      [userId, equipment_id, event_name, quantity, borrow_date, return_date, permit_file_path]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Pengajuan peminjaman berhasil dikirim dan menunggu persetujuan Admin.',
      data: result.rows[0],
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

// 2. Lihat daftar peminjaman (ADMIN lihat semua, USER lihat milik sendiri)
const getAllLoans = async (req, res) => {
  const { status } = req.query;

  try {
    let query = `
      SELECT 
        lr.*,
        lr.admin_notes AS admin_note,
        rv.notes AS return_notes,
        rv.return_condition AS return_condition,
        u.full_name AS borrower_name,
        u.email AS borrower_email,
        e.name AS equipment_name,
        e.category AS equipment_category
      FROM public.loan_requests lr
      JOIN public.users u ON lr.user_id = u.id
      JOIN public.equipments e ON lr.equipment_id = e.id
      LEFT JOIN LATERAL (
        SELECT notes, return_condition
        FROM public.return_verifications
        WHERE loan_request_id = lr.id
        ORDER BY verified_at DESC NULLS LAST
        LIMIT 1
      ) rv ON true
      WHERE 1=1
    `;
    const values = [];

    if (req.user.role !== 'ADMIN') {
      values.push(req.user.id);
      query += ` AND lr.user_id = $${values.length}`;
    }

    if (status) {
      values.push(status.toUpperCase());
      query += ` AND lr.status = $${values.length}`;
    }

    query += ' ORDER BY lr.created_at DESC';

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

// 3. Lihat detail 1 peminjaman berdasarkan ID
const getLoanById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
        lr.*,
        lr.admin_notes AS admin_note,
        rv.notes AS return_notes,
        rv.return_condition AS return_condition,
        u.full_name AS borrower_name,
        u.email AS borrower_email,
        e.name AS equipment_name,
        e.category AS equipment_category,
        e.condition AS equipment_condition
      FROM public.loan_requests lr
      JOIN public.users u ON lr.user_id = u.id
      JOIN public.equipments e ON lr.equipment_id = e.id
      LEFT JOIN LATERAL (
        SELECT notes, return_condition
        FROM public.return_verifications
        WHERE loan_request_id = lr.id
        ORDER BY verified_at DESC NULLS LAST
        LIMIT 1
      ) rv ON true
      WHERE lr.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Data pengajuan peminjaman tidak ditemukan.',
      });
    }

    const loan = result.rows[0];
    if (req.user.role !== 'ADMIN' && loan.user_id !== req.user.id) {
      return res.status(403).json({
        status: 'error',
        message: 'Anda tidak memiliki akses ke data peminjaman ini.',
      });
    }

    return res.status(200).json({ status: 'success', data: loan });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

// 4. Setujui peminjaman & potong stok alat secara atomik (ADMIN)
const approveLoan = async (req, res) => {
  const { id } = req.params;
  const rawNote =
    req.body?.admin_notes ??
    req.body?.admin_note ??
    req.body?.adminNote ??
    req.body?.notes;
  const normalizedNote =
    typeof rawNote === 'string' && rawNote.trim().length > 0
      ? rawNote.trim()
      : null;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const loanRes = await client.query(
      'SELECT * FROM public.loan_requests WHERE id = $1 FOR UPDATE',
      [id]
    );

    if (loanRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ status: 'error', message: 'Pengajuan peminjaman tidak ditemukan.' });
    }

    const loan = loanRes.rows[0];
    if (loan.status !== 'PENDING') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        status: 'error',
        message: `Pengajuan sudah berstatus ${loan.status} dan tidak dapat disetujui ulang.`,
      });
    }

    const equipRes = await client.query(
      'SELECT id, name, available_stock FROM public.equipments WHERE id = $1 FOR UPDATE',
      [loan.equipment_id]
    );
    const equipment = equipRes.rows[0];

    if (equipment.available_stock < loan.quantity) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        status: 'error',
        message: `Stok ${equipment.name} tersisa ${equipment.available_stock}, tidak cukup untuk menyetujui ${loan.quantity} unit.`,
      });
    }

    await client.query(
      'UPDATE public.equipments SET available_stock = available_stock - $1 WHERE id = $2',
      [loan.quantity, loan.equipment_id]
    );

    const updatedLoan = await client.query(
      `UPDATE public.loan_requests
       SET status = 'APPROVED', admin_notes = $1
       WHERE id = $2
       RETURNING *, admin_notes AS admin_note`,
      [normalizedNote, id]
    );

    await client.query('COMMIT');

    return res.status(200).json({
      status: 'success',
      message: 'Pengajuan peminjaman disetujui dan stok alat otomatis berkurang.',
      data: updatedLoan.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    return res.status(500).json({ status: 'error', message: error.message });
  } finally {
    client.release();
  }
};

// 5. Tolak peminjaman (ADMIN)
const rejectLoan = async (req, res) => {
  const { id } = req.params;
  const rawNote =
    req.body?.admin_notes ??
    req.body?.admin_note ??
    req.body?.adminNote ??
    req.body?.notes;
  const normalizedNote =
    typeof rawNote === 'string' && rawNote.trim().length > 0
      ? rawNote.trim()
      : 'Ditolak oleh Admin Logistik';

  try {
    const loanRes = await pool.query('SELECT * FROM public.loan_requests WHERE id = $1', [id]);
    if (loanRes.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Pengajuan peminjaman tidak ditemukan.' });
    }

    if (loanRes.rows[0].status !== 'PENDING') {
      return res.status(400).json({
        status: 'error',
        message: `Pengajuan sudah berstatus ${loanRes.rows[0].status}.`,
      });
    }

    const result = await pool.query(
      `UPDATE public.loan_requests
       SET status = 'REJECTED', admin_notes = $1
       WHERE id = $2
       RETURNING *, admin_notes AS admin_note`,
      [normalizedNote, id]
    );

    return res.status(200).json({
      status: 'success',
      message: 'Pengajuan peminjaman ditolak.',
      data: result.rows[0],
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

// 6. Batalkan pengajuan yang masih PENDING (USER pemilik pengajuan)
const cancelLoan = async (req, res) => {
  const { id } = req.params;

  try {
    const loanRes = await pool.query('SELECT * FROM public.loan_requests WHERE id = $1', [id]);
    if (loanRes.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Pengajuan peminjaman tidak ditemukan.' });
    }

    const loan = loanRes.rows[0];
    if (loan.user_id !== req.user.id) {
      return res.status(403).json({
        status: 'error',
        message: 'Anda hanya dapat membatalkan pengajuan milik Anda sendiri.',
      });
    }

    if (loan.status !== 'PENDING') {
      return res.status(400).json({
        status: 'error',
        message: 'Hanya pengajuan berstatus PENDING yang dapat dibatalkan.',
      });
    }

    const result = await pool.query(
      `UPDATE public.loan_requests SET status = 'CANCELLED' WHERE id = $1 RETURNING *`,
      [id]
    );

    return res.status(200).json({
      status: 'success',
      message: 'Pengajuan peminjaman berhasil dibatalkan.',
      data: result.rows[0],
    });
  } catch (error) {
    return res.status(500).json({ status: 'error', message: error.message });
  }
};

module.exports = {
  createLoanRequest,
  getAllLoans,
  getLoanById,
  approveLoan,
  rejectLoan,
  cancelLoan,
};