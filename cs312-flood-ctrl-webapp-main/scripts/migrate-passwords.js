// scripts/migrate-passwords.js - Hash all plain text passwords in the database
const bcrypt = require('bcrypt');
const pool = require('../server/database');

const SALT_ROUNDS = 10;

async function migratePasswords() {
  let connection;

  try {
    console.log('🔐 Starting password migration...\n');

    connection = await pool.getConnection();

    // Get all users with plain text passwords (not starting with $2)
    const [users] = await connection.execute(
      "SELECT id, username, password FROM users WHERE password NOT LIKE '$2%'"
    );

    if (users.length === 0) {
      console.log('✅ All passwords are already hashed!');
      return;
    }

    console.log(`Found ${users.length} users with plain text passwords:\n`);

    let successCount = 0;
    let errorCount = 0;

    // Hash each password
    for (const user of users) {
      try {
        console.log(`Processing user: ${user.username}`);
        console.log(`  - Current password (plain text): ${user.password}`);

        // Hash the password
        const hashedPassword = await bcrypt.hash(user.password, SALT_ROUNDS);

        // Update the database
        await connection.execute(
          'UPDATE users SET password = ? WHERE id = ?',
          [hashedPassword, user.id]
        );

        console.log(`  ✅ Password hashed successfully`);
        console.log(`  - New hash: ${hashedPassword.substring(0, 20)}...\n`);

        successCount++;

      } catch (error) {
        console.error(`  ❌ Error hashing password for ${user.username}:`, error.message);
        errorCount++;
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 Migration Summary:');
    console.log('='.repeat(60));
    console.log(`✅ Successfully migrated: ${successCount} users`);
    console.log(`❌ Errors: ${errorCount} users`);
    console.log(`📝 Total users processed: ${users.length}`);
    console.log('='.repeat(60) + '\n');

    if (successCount > 0) {
      console.log('🎉 Password migration completed successfully!');
      console.log('💡 All users can now login with their original passwords.');
      console.log('🔒 Passwords are now securely hashed using bcrypt.\n');
    }

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    throw error;

  } finally {
    if (connection) {
      connection.release();
      console.log('🔌 Database connection released.');
    }

    // Close the pool
    await pool.end();
    console.log('🔌 Database pool closed.');
  }
}

// Run the migration
if (require.main === module) {
  migratePasswords()
    .then(() => {
      console.log('\n✨ Migration script completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Migration script failed:', error);
      process.exit(1);
    });
}

module.exports = migratePasswords;
