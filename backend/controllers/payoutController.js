const crypto = require("crypto");
const db = require("../config/db");
const { getWalletBalance } = require("../services/walletService");

const ownerFor = (req) => req.user.role === "super_admin"
  ? { type: "PLATFORM", id: 0 }
  : { type: "EO", id: Number(req.user.id) };

const makeCode = () => `PO-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

const getWallet = async (req, res) => {
  try {
    const owner = ownerFor(req);
    const balance = await getWalletBalance(owner.type, owner.id);
    const [recent] = await db.query(
      `SELECT id, request_code, amount, status, bank_name, account_number, account_holder,
              requested_at, reviewed_at, paid_at, rejection_reason, proof_file, transfer_reference
       FROM payout_requests WHERE owner_type = ? AND owner_id = ? ORDER BY id DESC LIMIT 10`,
      [owner.type, owner.id]
    );
    const [accounts] = await db.query(
      `SELECT id, bank_name, account_number, account_holder, label, is_primary
       FROM payout_bank_accounts WHERE owner_type = ? AND owner_id = ? AND is_active = 1
       ORDER BY is_primary DESC, id DESC`, [owner.type, owner.id]
    );
    return res.json({ success: true, owner, ...balance, recent_payouts: recent, bank_accounts: accounts });
  } catch (error) {
    console.error("GET WALLET ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengambil data saldo." });
  }
};

const getBankAccounts = async (req, res) => {
  try {
    const owner = ownerFor(req);
    const [rows] = await db.query(
      `SELECT id, bank_name, account_number, account_holder, label, is_primary
       FROM payout_bank_accounts WHERE owner_type = ? AND owner_id = ? AND is_active = 1
       ORDER BY is_primary DESC, id DESC`, [owner.type, owner.id]
    );
    return res.json({ success: true, bank_accounts: rows });
  } catch (error) {
    console.error("GET PAYOUT BANKS ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengambil rekening." });
  }
};

const createBankAccount = async (req, res) => {
  try {
    const owner = ownerFor(req);
    const { bank_name, account_number, account_holder, label, is_primary } = req.body;
    if (!bank_name?.trim() || !account_number?.trim() || !account_holder?.trim()) {
      return res.status(400).json({ success: false, message: "Nama bank, nomor rekening, dan nama pemilik wajib diisi." });
    }
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      if (is_primary) await connection.query(
        `UPDATE payout_bank_accounts SET is_primary = 0 WHERE owner_type = ? AND owner_id = ?`, [owner.type, owner.id]
      );
      const [result] = await connection.query(
        `INSERT INTO payout_bank_accounts (owner_type, owner_id, bank_name, account_number, account_holder, label, is_primary)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [owner.type, owner.id, bank_name.trim(), account_number.trim(), account_holder.trim(), label?.trim() || null, is_primary ? 1 : 0]
      );
      await connection.commit();
      return res.status(201).json({ success: true, message: "Rekening berhasil ditambahkan.", id: result.insertId });
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
  } catch (error) {
    console.error("CREATE PAYOUT BANK ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal menambahkan rekening." });
  }
};

const deleteBankAccount = async (req, res) => {
  try {
    const owner = ownerFor(req);
    const [result] = await db.query(
      `UPDATE payout_bank_accounts SET is_active = 0, is_primary = 0 WHERE id = ? AND owner_type = ? AND owner_id = ?`,
      [req.params.id, owner.type, owner.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: "Rekening tidak ditemukan." });
    return res.json({ success: true, message: "Rekening berhasil dihapus." });
  } catch (error) {
    console.error("DELETE PAYOUT BANK ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal menghapus rekening." });
  }
};

const requestPayout = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const owner = ownerFor(req);
    const amount = Number(req.body.amount);
    const bankAccountId = Number(req.body.bank_account_id);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: "Nominal pencairan harus lebih dari 0." });
    }
    if (!bankAccountId) return res.status(400).json({ success: false, message: "Pilih rekening tujuan pencairan." });

    await connection.beginTransaction();
    await connection.query(`INSERT IGNORE INTO wallet_accounts (owner_type, owner_id) VALUES (?, ?)`, [owner.type, owner.id]);
    await connection.query(`SELECT id FROM wallet_accounts WHERE owner_type = ? AND owner_id = ? FOR UPDATE`, [owner.type, owner.id]);
    const [banks] = await connection.query(
      `SELECT * FROM payout_bank_accounts WHERE id = ? AND owner_type = ? AND owner_id = ? AND is_active = 1 FOR UPDATE`,
      [bankAccountId, owner.type, owner.id]
    );
    if (!banks.length) { await connection.rollback(); return res.status(404).json({ success: false, message: "Rekening tujuan tidak valid." }); }

    const [balanceRows] = await connection.query(
      `SELECT COALESCE(SUM(amount), 0) AS available_balance FROM wallet_ledger
       WHERE owner_type = ? AND owner_id = ? AND available_at <= NOW() FOR UPDATE`, [owner.type, owner.id]
    );
    const balance = Number(balanceRows[0]?.available_balance || 0);
    if (amount > balance) { await connection.rollback(); return res.status(400).json({ success: false, message: "Saldo tersedia tidak mencukupi.", available_balance: balance }); }

    const bank = banks[0];
    const [created] = await connection.query(
      `INSERT INTO payout_requests
       (request_code, owner_type, owner_id, bank_account_id, bank_name, account_number, account_holder, amount, status, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
      [makeCode(), owner.type, owner.id, bank.id, bank.bank_name, bank.account_number, bank.account_holder, amount, req.body.note?.trim() || null]
    );
    await connection.query(
      `INSERT INTO wallet_ledger (owner_type, owner_id, entry_type, amount, reference_key, payout_id, description, available_at)
       VALUES (?, ?, 'PAYOUT_HOLD', ?, ?, ?, ?, NOW())`,
      [owner.type, owner.id, -amount, `PAYOUT:${created.insertId}:HOLD`, created.insertId, `Penahanan saldo pengajuan ${created.insertId}`]
    );
    await connection.commit();
    return res.status(201).json({ success: true, message: "Pengajuan pencairan berhasil dikirim.", payout_id: created.insertId });
  } catch (error) {
    await connection.rollback();
    console.error("REQUEST PAYOUT ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengajukan pencairan dana." });
  } finally { connection.release(); }
};

const listPayouts = async (req, res) => {
  try {
    const isAdmin = req.user.role === "super_admin";
    const params = [];
    let where = "";
    if (!isAdmin) { where = "WHERE p.owner_type = 'EO' AND p.owner_id = ?"; params.push(req.user.id); }
    if (isAdmin && req.query.status) { where = "WHERE p.status = ?"; params.push(String(req.query.status).toUpperCase()); }
    const [rows] = await db.query(
      `SELECT p.*, u.fullname AS organizer_name, u.email AS organizer_email
       FROM payout_requests p LEFT JOIN users u ON p.owner_id = u.id AND p.owner_type = 'EO'
       ${where} ORDER BY p.id DESC LIMIT 300`, params
    );
    return res.json({ success: true, payouts: rows });
  } catch (error) {
    console.error("LIST PAYOUTS ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengambil daftar pencairan." });
  }
};

const reviewPayout = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { status, rejection_reason, transfer_reference, proof_file } = req.body;
    const nextStatus = String(status || "").toUpperCase();
    if (!["APPROVED", "PROCESSING", "PAID", "REJECTED"].includes(nextStatus)) {
      return res.status(400).json({ success: false, message: "Status pencairan tidak valid." });
    }
    await connection.beginTransaction();
    const [rows] = await connection.query(`SELECT * FROM payout_requests WHERE id = ? FOR UPDATE`, [req.params.id]);
    if (!rows.length) { await connection.rollback(); return res.status(404).json({ success: false, message: "Pengajuan tidak ditemukan." }); }
    const payout = rows[0];
    const current = payout.status;
    const transitions = { PENDING: ["APPROVED", "REJECTED"], APPROVED: ["PROCESSING", "PAID", "REJECTED"], PROCESSING: ["PAID", "REJECTED"] };
    if (!transitions[current]?.includes(nextStatus)) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: `Tidak dapat mengubah status ${current} menjadi ${nextStatus}.` });
    }
    if (nextStatus === "REJECTED" && !rejection_reason?.trim()) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: "Alasan penolakan wajib diisi." });
    }
    if (nextStatus === "PAID" && !transfer_reference?.trim() && !proof_file?.trim()) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: "Isi nomor referensi transfer atau bukti transfer sebelum menandai Paid." });
    }
    await connection.query(
      `UPDATE payout_requests SET status = ?, rejection_reason = ?, transfer_reference = COALESCE(?, transfer_reference),
       proof_file = COALESCE(?, proof_file), reviewed_by = ?, reviewed_at = COALESCE(reviewed_at, NOW()),
       paid_at = CASE WHEN ? = 'PAID' THEN NOW() ELSE paid_at END WHERE id = ?`,
      [nextStatus, nextStatus === "REJECTED" ? rejection_reason.trim() : payout.rejection_reason,
        transfer_reference?.trim() || null, proof_file?.trim() || null, req.user.id, nextStatus, payout.id]
    );
    if (nextStatus === "REJECTED") {
      await connection.query(
        `INSERT INTO wallet_ledger (owner_type, owner_id, entry_type, amount, reference_key, payout_id, description, available_at)
         VALUES (?, ?, 'PAYOUT_RELEASE', ?, ?, ?, ?, NOW())`,
        [payout.owner_type, payout.owner_id, Number(payout.amount), `PAYOUT:${payout.id}:RELEASE`, payout.id, `Pengembalian saldo pengajuan ${payout.request_code}`]
      );
    }
    await connection.commit();
    return res.json({ success: true, message: `Pengajuan berhasil diperbarui menjadi ${nextStatus}.` });
  } catch (error) {
    await connection.rollback();
    console.error("REVIEW PAYOUT ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal memperbarui pengajuan pencairan." });
  } finally { connection.release(); }
};

const getPayoutSummary = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT status, COUNT(*) AS total_requests, COALESCE(SUM(amount),0) AS total_amount
       FROM payout_requests GROUP BY status`
    );
    const [commission] = await db.query(
      `SELECT COALESCE(SUM(amount),0) AS total_commission FROM wallet_ledger
       WHERE owner_type = 'PLATFORM' AND entry_type = 'PLATFORM_COMMISSION'`
    );
    const [settings] = await db.query(
      `SELECT setting_value FROM platform_settings WHERE setting_key = 'platform_commission_percent' LIMIT 1`
    );
    return res.json({ success: true, payout_summary: rows, total_platform_commission: Number(commission[0]?.total_commission || 0), commission_percent: Number(settings[0]?.setting_value || 10) });
  } catch (error) {
    console.error("PAYOUT SUMMARY ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengambil ringkasan pencairan." });
  }
};

const updateCommission = async (req, res) => {
  try {
    const percent = Number(req.body.commission_percent);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      return res.status(400).json({ success: false, message: "Komisi harus berada di antara 0 sampai 100 persen." });
    }
    await db.query(
      `INSERT INTO platform_settings (setting_key, setting_value, updated_by)
       VALUES ('platform_commission_percent', ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
      [percent.toFixed(2), req.user.id]
    );
    return res.json({ success: true, message: "Komisi platform berhasil diperbarui.", commission_percent: percent });
  } catch (error) {
    console.error("UPDATE COMMISSION ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal memperbarui komisi platform." });
  }
};

module.exports = { getWallet, getBankAccounts, createBankAccount, deleteBankAccount, requestPayout, listPayouts, reviewPayout, getPayoutSummary, updateCommission };
