const db = require("../config/db");

const createWalletEntriesForOrder = async (connection, orderId) => {
  const [details] = await connection.query(
    `SELECT od.id AS order_detail_id, od.order_id, od.subtotal,
            e.id AS event_id, e.organizer_id, e.event_name, e.event_date
     FROM order_details od
     INNER JOIN ticket_categories tc ON tc.id = od.ticket_category_id
     INNER JOIN events e ON e.id = tc.event_id
     WHERE od.order_id = ?`,
    [orderId]
  );

  if (!details.length) throw new Error("Detail pesanan tidak ditemukan untuk pencatatan saldo.");

  const [settings] = await connection.query(
    `SELECT setting_value FROM platform_settings WHERE setting_key = 'platform_commission_percent' LIMIT 1`
  );
  const commissionPercent = Number(settings[0]?.setting_value ?? 10);
  if (!Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100) {
    throw new Error("Persentase komisi platform tidak valid.");
  }

  for (const detail of details) {
    const organizerId = Number(detail.organizer_id);
    if (!organizerId) throw new Error(`Event ${detail.event_name} belum memiliki organizer_id.`);

    const gross = Number(detail.subtotal || 0);
    const fee = Math.round((gross * commissionPercent) / 100 * 100) / 100;
    const net = Math.round((gross - fee) * 100) / 100;
    const eventDate = detail.event_date ? new Date(detail.event_date) : new Date();
    // Dana EO dilepas sehari setelah tanggal event. Platform commission tersedia setelah pembayaran settle.
    eventDate.setDate(eventDate.getDate() + 1);
    const releaseAt = eventDate > new Date() ? eventDate : new Date();

    await connection.query(
      `INSERT IGNORE INTO wallet_ledger
       (owner_type, owner_id, entry_type, amount, reference_key, order_id, order_detail_id, description, available_at)
       VALUES ('EO', ?, 'TICKET_EARNING', ?, ?, ?, ?, ?, ?)`,
      [organizerId, net, `ORDER_DETAIL:${detail.order_detail_id}:EO`, orderId, detail.order_detail_id,
        `Pendapatan tiket ${detail.event_name}`, releaseAt]
    );

    await connection.query(
      `INSERT IGNORE INTO wallet_ledger
       (owner_type, owner_id, entry_type, amount, reference_key, order_id, order_detail_id, description, available_at)
       VALUES ('PLATFORM', 0, 'PLATFORM_COMMISSION', ?, ?, ?, ?, ?, NOW())`,
      [fee, `ORDER_DETAIL:${detail.order_detail_id}:PLATFORM`, orderId, detail.order_detail_id,
        `Komisi TicketVerse dari ${detail.event_name}`]
    );
  }
};

const getWalletBalance = async (ownerType, ownerId, executor = db) => {
  const [rows] = await executor.query(
    `SELECT
       COALESCE(SUM(CASE WHEN available_at <= NOW() THEN amount ELSE 0 END), 0) AS available_balance,
       COALESCE(SUM(CASE WHEN available_at > NOW() THEN amount ELSE 0 END), 0) AS held_balance
     FROM wallet_ledger
     WHERE owner_type = ? AND owner_id = ?`,
    [ownerType, ownerId]
  );
  return {
    available_balance: Number(rows[0]?.available_balance || 0),
    held_balance: Number(rows[0]?.held_balance || 0),
  };
};

module.exports = { createWalletEntriesForOrder, getWalletBalance };
