
const db = require("./config/db");

async function checkDatabase() {
  try {
    const [info] = await db.query(`
      SELECT
        DATABASE() AS database_name,
        @@hostname AS mysql_host,
        @@port AS mysql_port,
        CURRENT_USER() AS mysql_user
    `);

    console.log("\n=== DATABASE BACKEND ===");
    console.table(info);

    const [tables] = await db.query(`
      SHOW TABLES LIKE 'wallet_accounts'
    `);

    console.log("\n=== WALLET ACCOUNTS ===");
    console.table(tables);

    const [accounts] = await db.query(`
      SELECT * FROM wallet_accounts
    `);

    console.log("\n=== DATA WALLET ===");
    console.table(accounts);

  } catch (error) {
    console.error("DATABASE CHECK ERROR:", error);
  } finally {
    await db.end();
  }
}

checkDatabase();
