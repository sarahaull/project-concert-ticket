const db = require("../config/db");
const bcrypt = require("bcryptjs");

const getOrganizerId = (req) => {
  return req.user?.id || req.user?.userId || req.user?.user_id;
};

const sendServerError = (res, error, message) => {
  console.error(message, error);

  return res.status(500).json({
    success: false,
    message,
  });
};

const findOrganizer = async (organizerId) => {
  const [rows] = await db.query(
    `
    SELECT
      id,
      fullname,
      username,
      email,
      phone,
      gender,
      birth_date,
      photo,
      role,
      created_at,
      updated_at
    FROM users
    WHERE id = ?
      AND role = 'event_organizer'
    LIMIT 1
    `,
    [organizerId]
  );

  return rows[0] || null;
};

const getProfile = async (req, res) => {
  try {
    const organizerId = getOrganizerId(req);

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "User belum terautentikasi.",
      });
    }

    const organizer = await findOrganizer(organizerId);

    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: "Data event organizer tidak ditemukan.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Berhasil mengambil profil organizer.",
      data: {
        ...organizer,
        avatar: organizer.photo,
      },
    });
  } catch (error) {
    return sendServerError(
      res,
      error,
      "Gagal mengambil profil organizer."
    );
  }
};

const updateProfile = async (req, res) => {
  try {
    const organizerId = getOrganizerId(req);

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "User belum terautentikasi.",
      });
    }

    const organizer = await findOrganizer(organizerId);

    if (!organizer) {
      return res.status(404).json({
        success: false,
        message: "Data event organizer tidak ditemukan.",
      });
    }

    const body = req.body || {};

    const {
      fullname,
      phone,
      gender,
      birth_date,
      photo,
      avatar,
    } = body;

    const updatedFullname =
      fullname !== undefined
        ? String(fullname).trim()
        : organizer.fullname;

    const updatedPhone =
      phone !== undefined
        ? String(phone).trim()
        : organizer.phone;

    const updatedGender =
      gender !== undefined
        ? gender
        : organizer.gender;

    const updatedBirthDate =
      birth_date !== undefined
        ? birth_date || null
        : organizer.birth_date;

    const updatedPhoto = req.file
      ? `/uploads/profiles/${req.file.filename}`
      : photo !== undefined
        ? photo
        : avatar !== undefined
          ? avatar
          : organizer.photo;

    if (!updatedFullname) {
      return res.status(400).json({
        success: false,
        message: "Nama lengkap wajib diisi.",
      });
    }

    if (
      updatedGender &&
      !["Laki-laki", "Perempuan"].includes(updatedGender)
    ) {
      return res.status(400).json({
        success: false,
        message: "Jenis kelamin tidak valid.",
      });
    }

    await db.query(
      `
      UPDATE users
      SET
        fullname = ?,
        phone = ?,
        gender = ?,
        birth_date = ?,
        photo = ?
      WHERE id = ?
        AND role = 'event_organizer'
      `,
      [
        updatedFullname,
        updatedPhone || null,
        updatedGender || null,
        updatedBirthDate,
        updatedPhoto || null,
        organizerId,
      ]
    );

    const updatedOrganizer = await findOrganizer(organizerId);

    return res.status(200).json({
      success: true,
      message: "Profil organizer berhasil diperbarui.",
      data: {
        ...updatedOrganizer,
        avatar: updatedOrganizer.photo,
      },
    });
  } catch (error) {
    return sendServerError(
      res,
      error,
      "Gagal memperbarui profil organizer."
    );
  }
};

const getEventStats = async (req, res) => {
  try {
    const organizerId = getOrganizerId(req);

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "User belum terautentikasi.",
      });
    }

    const [columns] = await db.query(
      "SHOW COLUMNS FROM events LIKE 'organizer_id'"
    );

    if (columns.length === 0) {
      return res.status(400).json({
        success: false,
        message:
          "Kolom organizer_id belum tersedia pada tabel events.",
      });
    }

    const [eventStats] = await db.query(
      `
      SELECT
        COUNT(DISTINCT e.id) AS total_events,
        COUNT(DISTINCT CASE
          WHEN e.event_date >= CURDATE()
          THEN e.id
        END) AS upcoming_events,
        COUNT(DISTINCT CASE
          WHEN e.event_date < CURDATE()
          THEN e.id
        END) AS past_events
      FROM events e
      WHERE e.organizer_id = ?
      `,
      [organizerId]
    );

    const [ticketStats] = await db.query(
      `
      SELECT
        COALESCE(SUM(od.quantity), 0) AS total_tickets,
        COALESCE(SUM(
          CASE
            WHEN o.payment_status = 'Paid'
            THEN od.quantity
            ELSE 0
          END
        ), 0) AS sold_tickets,
        COALESCE(SUM(
          CASE
            WHEN o.payment_status = 'Paid'
            THEN od.subtotal
            ELSE 0
          END
        ), 0) AS total_revenue
      FROM events e
      INNER JOIN ticket_categories tc
        ON tc.event_id = e.id
      INNER JOIN order_details od
        ON od.ticket_category_id = tc.id
      INNER JOIN orders o
        ON o.id = od.order_id
      WHERE e.organizer_id = ?
      `,
      [organizerId]
    );

    return res.status(200).json({
      success: true,
      message: "Berhasil mengambil statistik organizer.",
      data: {
        total_events: Number(eventStats[0]?.total_events || 0),
        upcoming_events: Number(
          eventStats[0]?.upcoming_events || 0
        ),
        past_events: Number(eventStats[0]?.past_events || 0),
        total_tickets: Number(
          ticketStats[0]?.total_tickets || 0
        ),
        sold_tickets: Number(
          ticketStats[0]?.sold_tickets || 0
        ),
        total_revenue: Number(
          ticketStats[0]?.total_revenue || 0
        ),
      },
    });
  } catch (error) {
    return sendServerError(
      res,
      error,
      "Gagal mengambil statistik organizer."
    );
  }
};

const getMyEvents = async (req, res) => {
  try {
    const organizerId = getOrganizerId(req);

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "User belum terautentikasi.",
      });
    }

    const [events] = await db.query(
      `
      SELECT
        e.id,
        e.organizer_id,
        e.event_name,
        e.description,
        e.poster,
        e.event_date,
        e.event_time,
        e.ticket_sale_start,
        e.ticket_sale_end,
        e.status,
        e.created_at,

        c.category_name,
        a.artist_name,
        v.venue_name,
        v.city,

        COALESCE(ticket.total_quota, 0) AS total_quota,
        COALESCE(ticket.remaining_ticket, 0) AS remaining_ticket,
        COALESCE(sales.sold_tickets, 0) AS sold_tickets

      FROM events e

      LEFT JOIN categories c
        ON c.id = e.category_id

      LEFT JOIN artists a
        ON a.id = e.artist_id

      LEFT JOIN venues v
        ON v.id = e.venue_id

      LEFT JOIN (
        SELECT
          event_id,
          SUM(quota) AS total_quota,
          SUM(remaining_ticket) AS remaining_ticket
        FROM ticket_categories
        GROUP BY event_id
      ) ticket
        ON ticket.event_id = e.id

      LEFT JOIN (
        SELECT
          tc.event_id,
          SUM(od.quantity) AS sold_tickets
        FROM ticket_categories tc

        INNER JOIN order_details od
          ON od.ticket_category_id = tc.id

        INNER JOIN orders o
          ON o.id = od.order_id
          AND o.payment_status = 'Paid'

        GROUP BY tc.event_id
      ) sales
        ON sales.event_id = e.id

      WHERE e.organizer_id = ?

      ORDER BY e.created_at DESC
      `,
      [organizerId]
    );

    return res.status(200).json({
      success: true,
      message: "Berhasil mengambil event organizer.",
      data: events,
    });

  } catch (error) {
    return sendServerError(
      res,
      error,
      "Gagal mengambil daftar event organizer."
    );
  }
};

const getEventBookings = async (req, res) => {
  try {
    const organizerId = getOrganizerId(req);

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "User belum terautentikasi.",
      });
    }

    const [columns] = await db.query(
      "SHOW COLUMNS FROM events LIKE 'organizer_id'"
    );

    if (columns.length === 0) {
      return res.status(400).json({
        success: false,
        message:
          "Kolom organizer_id belum tersedia pada tabel events.",
      });
    }

    const [bookings] = await db.query(
      `
      SELECT
        o.id AS order_id,
        o.order_code,
        o.payment_status,
        o.order_date,
        o.total_price,

        u.id AS customer_id,
        u.fullname AS customer_name,
        u.email AS customer_email,
        u.phone AS customer_phone,

        e.id AS event_id,
        e.event_name,
        e.event_date,

        tc.category_name AS ticket_category,
        SUM(od.quantity) AS quantity,
        SUM(od.subtotal) AS subtotal

      FROM orders o

      INNER JOIN users u
        ON u.id = o.user_id

      INNER JOIN order_details od
        ON od.order_id = o.id

      INNER JOIN ticket_categories tc
        ON tc.id = od.ticket_category_id

      INNER JOIN events e
        ON e.id = tc.event_id

      WHERE e.organizer_id = ?

      GROUP BY
        o.id,
        o.order_code,
        o.payment_status,
        o.order_date,
        o.total_price,
        u.id,
        u.fullname,
        u.email,
        u.phone,
        e.id,
        e.event_name,
        e.event_date,
        tc.id,
        tc.category_name

      ORDER BY o.order_date DESC
      `,
      [organizerId]
    );

    return res.status(200).json({
      success: true,
      message: "Berhasil mengambil data pemesanan event.",
      data: bookings,
    });
  } catch (error) {
    return sendServerError(
      res,
      error,
      "Gagal mengambil data pemesanan event."
    );
  }
};

const getOrganizerApplication = async (req, res) => {
  try {
    const userId = getOrganizerId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "User belum terautentikasi." });
    }

    const [users] = await db.query(
      "SELECT id, role FROM users WHERE id = ? LIMIT 1",
      [userId]
    );
    if (!users.length) {
      return res.status(404).json({ success: false, message: "User tidak ditemukan." });
    }

    const [rows] = await db.query(
      `SELECT id, user_id, organization_name, organization_type, responsible_name,
              address, description, instagram, website, status, rejection_reason,
              reviewed_by, reviewed_at, created_at, updated_at
       FROM organizer_profiles WHERE user_id = ? LIMIT 1`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      role: users[0].role,
      data: rows[0] || null,
    });
  } catch (error) {
    return sendServerError(res, error, "Gagal mengambil status pengajuan organizer.");
  }
};

const submitOrganizerApplication = async (req, res) => {
  try {
    const userId = getOrganizerId(req);
    if (!userId) {
      return res.status(401).json({ success: false, message: "User belum terautentikasi." });
    }

    const {
      organization_name,
      organization_type = "individual",
      responsible_name,
      address,
      description,
      instagram,
      website,
    } = req.body || {};

    if (!organization_name?.trim() || !responsible_name?.trim() || !address?.trim() || !description?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Nama organisasi, nama penanggung jawab, alamat, dan deskripsi wajib diisi.",
      });
    }

    if (!["company", "community", "individual"].includes(organization_type)) {
      return res.status(400).json({ success: false, message: "Jenis organisasi tidak valid." });
    }

    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const [users] = await connection.query(
        "SELECT id, role FROM users WHERE id = ? FOR UPDATE",
        [userId]
      );
      if (!users.length) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: "User tidak ditemukan." });
      }
      if (users[0].role === "event_organizer") {
        await connection.rollback();
        return res.status(409).json({ success: false, message: "Akun ini sudah menjadi event organizer." });
      }
      if (users[0].role !== "customer") {
        await connection.rollback();
        return res.status(403).json({ success: false, message: "Hanya akun customer yang dapat mengajukan menjadi organizer." });
      }

      const [existing] = await connection.query(
        "SELECT id, status FROM organizer_profiles WHERE user_id = ? FOR UPDATE",
        [userId]
      );

      if (existing.length && existing[0].status === "pending") {
        await connection.rollback();
        return res.status(409).json({ success: false, message: "Pengajuan kamu masih menunggu pemeriksaan." });
      }
      if (existing.length && existing[0].status === "approved") {
        await connection.rollback();
        return res.status(409).json({ success: false, message: "Pengajuan kamu sudah disetujui." });
      }

      if (existing.length) {
        await connection.query(
          `UPDATE organizer_profiles
           SET organization_name = ?, organization_type = ?, responsible_name = ?,
               address = ?, description = ?, instagram = ?, website = ?,
               status = 'pending', rejection_reason = NULL, reviewed_by = NULL,
               reviewed_at = NULL, updated_at = CURRENT_TIMESTAMP
           WHERE user_id = ?`,
          [organization_name.trim(), organization_type, responsible_name.trim(), address.trim(),
           description.trim(), instagram?.trim() || null, website?.trim() || null, userId]
        );
      } else {
        await connection.query(
          `INSERT INTO organizer_profiles
           (user_id, organization_name, organization_type, responsible_name, address,
            description, instagram, website, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
          [userId, organization_name.trim(), organization_type, responsible_name.trim(), address.trim(),
           description.trim(), instagram?.trim() || null, website?.trim() || null]
        );
      }

      await connection.commit();
      return res.status(201).json({ success: true, message: "Pengajuan event organizer berhasil dikirim dan menunggu pemeriksaan." });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    return sendServerError(res, error, "Gagal mengirim pengajuan organizer.");
  }
};

const getOrganizerApplications = async (req, res) => {
  try {
    const status = req.query.status || "pending";
    const allowed = ["pending", "approved", "rejected", "all"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: "Filter status tidak valid." });
    }

    const where = status === "all" ? "" : "WHERE op.status = ?";
    const params = status === "all" ? [] : [status];
    const [rows] = await db.query(
      `SELECT op.*, u.fullname, u.username, u.email, u.phone
       FROM organizer_profiles op
       INNER JOIN users u ON u.id = op.user_id
       ${where}
       ORDER BY CASE WHEN op.status = 'pending' THEN 0 ELSE 1 END, op.created_at DESC`,
      params
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, error, "Gagal mengambil daftar pengajuan organizer.");
  }
};

const reviewOrganizerApplication = async (req, res) => {
  let connection;
  try {
    const reviewerId = getOrganizerId(req);
    const applicationId = Number(req.params.id);
    const { decision, rejection_reason } = req.body || {};

    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({ success: false, message: "ID pengajuan tidak valid." });
    }
    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({ success: false, message: "Keputusan harus approved atau rejected." });
    }
    if (decision === "rejected" && !rejection_reason?.trim()) {
      return res.status(400).json({ success: false, message: "Alasan penolakan wajib diisi." });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    const [applications] = await connection.query(
      "SELECT id, user_id, status FROM organizer_profiles WHERE id = ? FOR UPDATE",
      [applicationId]
    );
    if (!applications.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Pengajuan tidak ditemukan." });
    }
    if (applications[0].status !== "pending") {
      await connection.rollback();
      return res.status(409).json({ success: false, message: "Pengajuan ini sudah pernah diperiksa." });
    }

    const application = applications[0];
    await connection.query(
      `UPDATE organizer_profiles
       SET status = ?, rejection_reason = ?, reviewed_by = ?,
           reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [decision, decision === "rejected" ? rejection_reason.trim() : null, reviewerId, applicationId]
    );

    if (decision === "approved") {
      await connection.query(
        "UPDATE users SET role = 'event_organizer' WHERE id = ? AND role = 'customer'",
        [application.user_id]
      );
    }

    await connection.commit();
    return res.status(200).json({
      success: true,
      message: decision === "approved"
        ? "Pengajuan disetujui. User perlu logout lalu login kembali agar role terbaru terbaca."
        : "Pengajuan berhasil ditolak.",
    });
  } catch (error) {
    if (connection) await connection.rollback();
    return sendServerError(res, error, "Gagal memproses pengajuan organizer.");
  } finally {
    if (connection) connection.release();
  }
};


const changePassword = async (req, res) => {
  try {
    const organizerId =
      req.user?.id || req.user?.userId || req.user?.user_id;

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "User belum terautentikasi.",
      });
    }

    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Semua kolom password wajib diisi.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password baru minimal 8 karakter.",
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: "Password baru harus berbeda dari password lama.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Konfirmasi password tidak cocok.",
      });
    }

    const [users] = await db.query(
      `SELECT id, password
       FROM users
       WHERE id = ?
       AND role = 'event_organizer'
       LIMIT 1`,
      [organizerId]
    );

    if (!users.length) {
      return res.status(404).json({
        success: false,
        message: "Akun Event Organizer tidak ditemukan.",
      });
    }

    const user = users[0];

    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Password lama yang kamu masukkan salah.",
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.query(
      `UPDATE users
       SET password = ?
       WHERE id = ?
       AND role = 'event_organizer'`,
      [hashedPassword, organizerId]
    );

    return res.status(200).json({
      success: true,
      message: "Password berhasil diperbarui.",
    });
  } catch (error) {
    console.error("CHANGE ORGANIZER PASSWORD:", error);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat mengubah password.",
    });
  }
};


module.exports = {
  getProfile,
  updateProfile,
  getEventStats,
  getMyEvents,
  getEventBookings,
  changePassword,

  getOrganizerApplication,
  submitOrganizerApplication,
  getOrganizerApplications,
  reviewOrganizerApplication,
};