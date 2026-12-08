const db = require("../config/db");

const customerOnly = (req, res) => {
  if (String(req.user?.role || "").toLowerCase() !== "customer") {
    res.status(403).json({ success: false, message: "Fitur ini khusus customer." });
    return false;
  }
  return true;
};

const adminOnly = (req, res) => {
  if (String(req.user?.role || "").toLowerCase() !== "super_admin") {
    res.status(403).json({ success: false, message: "Akses hanya untuk Super Admin." });
    return false;
  }
  return true;
};

// Customer mengajukan refund untuk pesanan miliknya yang sudah Paid.
const createRefundRequest = async (req, res) => {
  if (!customerOnly(req, res)) return;
  const orderId = Number(req.params.orderId);
  const reason = String(req.body?.reason || "").trim();

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ success: false, message: "ID pesanan tidak valid." });
  }
  if (reason.length < 5) {
    return res.status(400).json({ success: false, message: "Alasan refund minimal 5 karakter." });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [orders] = await connection.query(
      `SELECT o.id, o.user_id, o.order_code, o.total_price, o.payment_status,
              MIN(e.event_date) AS event_date,
              COUNT(DISTINCT t.id) AS total_tickets,
              SUM(CASE WHEN t.check_in = 'Sudah' THEN 1 ELSE 0 END) AS checked_in
       FROM orders o
       LEFT JOIN order_details od ON od.order_id = o.id
       LEFT JOIN ticket_categories tc ON tc.id = od.ticket_category_id
       LEFT JOIN events e ON e.id = tc.event_id
       LEFT JOIN tickets t ON t.order_detail_id = od.id
       WHERE o.id = ? AND o.user_id = ?
       GROUP BY o.id
       FOR UPDATE`,
      [orderId, req.user.id]
    );

    if (!orders.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Pesanan tidak ditemukan." });
    }

    const order = orders[0];
    if (order.payment_status !== "Paid") {
      await connection.rollback();
      return res.status(400).json({ success: false, message: "Refund hanya dapat diajukan untuk pesanan yang sudah dibayar." });
    }
    if (order.event_date && new Date(order.event_date) < new Date(new Date().toDateString())) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: "Refund tidak dapat diajukan setelah tanggal acara." });
    }
    if (Number(order.total_tickets || 0) < 1 || Number(order.checked_in || 0) > 0) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: "Tiket sudah digunakan atau belum tersedia, sehingga refund tidak dapat diajukan." });
    }

    const [existing] = await connection.query(
      `SELECT id, status FROM refund_requests WHERE order_id = ? LIMIT 1`,
      [orderId]
    );
    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Pesanan ini sudah memiliki pengajuan refund.",
        refund: existing[0],
      });
    }

    const [inserted] = await connection.query(
      `INSERT INTO refund_requests
       (order_id, user_id, amount, reason, status)
       VALUES (?, ?, ?, ?, 'PENDING')`,
      [order.id, req.user.id, Number(order.total_price), reason]
    );

    await connection.commit();
    return res.status(201).json({
      success: true,
      message: "Pengajuan refund berhasil dikirim dan menunggu pemeriksaan Super Admin.",
      refund_id: inserted.insertId,
    });
  } catch (error) {
    await connection.rollback();
    console.error("CREATE REFUND REQUEST ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengajukan refund." });
  } finally {
    connection.release();
  }
};

const getMyRefundRequests = async (req, res) => {
  if (!customerOnly(req, res)) return;
  try {
    const [rows] = await db.query(
      `SELECT r.id, r.order_id, r.amount, r.reason, r.status,
              r.admin_note, r.rejection_reason, r.requested_at,
              r.reviewed_at, r.refunded_at, o.order_code,
              MIN(e.event_name) AS event_name, MIN(e.event_date) AS event_date
       FROM refund_requests r
       INNER JOIN orders o ON o.id = r.order_id
       LEFT JOIN order_details od ON od.order_id = o.id
       LEFT JOIN ticket_categories tc ON tc.id = od.ticket_category_id
       LEFT JOIN events e ON e.id = tc.event_id
       WHERE r.user_id = ?
       GROUP BY r.id
       ORDER BY r.id DESC`,
      [req.user.id]
    );
    return res.json({ success: true, refunds: rows });
  } catch (error) {
    console.error("GET MY REFUNDS ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengambil riwayat refund." });
  }
};

const getAllRefundRequests = async (req, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const status = String(req.query.status || "").toUpperCase();
    const allowed = ["PENDING", "APPROVED", "REJECTED", "REFUNDED"];
    const params = [];
    let where = "";
    if (status) {
      if (!allowed.includes(status)) {
        return res.status(400).json({ success: false, message: "Filter status refund tidak valid." });
      }
      where = "WHERE r.status = ?";
      params.push(status);
    }

    const [rows] = await db.query(
      `SELECT r.*, o.order_code, o.payment_status AS order_payment_status,
              u.fullname AS customer_name, u.email AS customer_email,
              MIN(e.event_name) AS event_name, MIN(e.event_date) AS event_date
       FROM refund_requests r
       INNER JOIN orders o ON o.id = r.order_id
       INNER JOIN users u ON u.id = r.user_id
       LEFT JOIN order_details od ON od.order_id = o.id
       LEFT JOIN ticket_categories tc ON tc.id = od.ticket_category_id
       LEFT JOIN events e ON e.id = tc.event_id
       ${where}
       GROUP BY r.id
       ORDER BY r.id DESC
       LIMIT 500`,
      params
    );
    return res.json({ success: true, refunds: rows });
  } catch (error) {
    console.error("GET ALL REFUNDS ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal mengambil daftar refund." });
  }
};

const reviewRefundRequest = async (req, res) => {
  if (!adminOnly(req, res)) return;
  const refundId = Number(req.params.id);
  const status = String(req.body?.status || "").toUpperCase();
  const rejectionReason = String(req.body?.rejection_reason || "").trim();
  const adminNote = String(req.body?.admin_note || "").trim();

  if (!Number.isInteger(refundId) || refundId <= 0) {
    return res.status(400).json({ success: false, message: "ID refund tidak valid." });
  }
  if (!["APPROVED", "REJECTED"].includes(status)) {
    return res.status(400).json({ success: false, message: "Status review harus APPROVED atau REJECTED." });
  }
  if (status === "REJECTED" && rejectionReason.length < 5) {
    return res.status(400).json({ success: false, message: "Alasan penolakan minimal 5 karakter." });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT id, status FROM refund_requests WHERE id = ? FOR UPDATE`,
      [refundId]
    );
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Pengajuan refund tidak ditemukan." });
    }
    if (rows[0].status !== "PENDING") {
      await connection.rollback();
      return res.status(409).json({ success: false, message: "Pengajuan ini sudah pernah diproses." });
    }

    await connection.query(
      `UPDATE refund_requests
       SET status = ?, admin_note = ?, rejection_reason = ?,
           reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [status, adminNote || null, status === "REJECTED" ? rejectionReason : null, req.user.id, refundId]
    );
    await connection.commit();
    return res.json({
      success: true,
      message: status === "APPROVED"
        ? "Refund disetujui. Silakan lakukan pengembalian dana melalui metode pembayaran/transfer yang digunakan."
        : "Pengajuan refund ditolak.",
    });
  } catch (error) {
    await connection.rollback();
    console.error("REVIEW REFUND ERROR:", error);
    return res.status(500).json({ success: false, message: "Gagal memproses pengajuan refund." });
  } finally {
    connection.release();
  }
};

// Dipanggil Super Admin setelah dana benar-benar sudah dikirim/dikembalikan.
// Dipanggil Super Admin setelah dana benar-benar sudah dikembalikan.
const completeRefund = async (req, res) => {
  if (!adminOnly(req, res)) return;

  const refundId = Number(req.params.id);
  const refundReference = String(
    req.body?.refund_reference || ""
  ).trim();

  if (!Number.isInteger(refundId) || refundId <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID refund tidak valid.",
    });
  }

  if (!refundReference) {
    return res.status(400).json({
      success: false,
      message: "Nomor referensi/bukti transaksi refund wajib diisi.",
    });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Kunci pengajuan refund agar tidak diproses bersamaan.
    const [refunds] = await connection.query(
      `
      SELECT
        id,
        order_id,
        status
      FROM refund_requests
      WHERE id = ?
      FOR UPDATE
      `,
      [refundId]
    );

    if (!refunds.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Pengajuan refund tidak ditemukan.",
      });
    }

    const refund = refunds[0];

    if (refund.status !== "APPROVED") {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "Refund harus berstatus APPROVED sebelum diselesaikan.",
      });
    }

    // Pastikan pesanan masih tersedia.
    const [orders] = await connection.query(
      `
      SELECT id
      FROM orders
      WHERE id = ?
      FOR UPDATE
      `,
      [refund.order_id]
    );

    if (!orders.length) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan.",
      });
    }

    // Tandai refund sudah benar-benar dikembalikan.
    await connection.query(
      `
      UPDATE refund_requests
      SET
        status = 'REFUNDED',
        refund_reference = ?,
        refunded_at = NOW()
      WHERE id = ?
        AND status = 'APPROVED'
      `,
      [refundReference, refundId]
    );

    await connection.commit();

    return res.json({
      success: true,
      message: "Refund berhasil diselesaikan. Tiket pesanan sudah tidak berlaku.",
      refund: {
        id: refundId,
        order_id: refund.order_id,
        status: "REFUNDED",
        refund_reference: refundReference,
      },
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("REFUND ROLLBACK ERROR:", rollbackError);
    }

    console.error("COMPLETE REFUND ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menyelesaikan refund.",
    });
  } finally {
    connection.release();
  }
};

module.exports = {
  createRefundRequest,
  getMyRefundRequests,
  getAllRefundRequests,
  reviewRefundRequest,
  completeRefund,
};
