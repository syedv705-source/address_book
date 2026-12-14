const path = require('path');
const mysql = require(path.join(__dirname, '../backend/node_modules/mysql2/promise'));
require(path.join(__dirname, '../backend/node_modules/dotenv')).config({ path: path.join(__dirname, '../backend/.env') });

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'internship_address_book',
    multipleStatements: true
  });

  console.log('Connected to MySQL database: internship_address_book');

  // Helper to check if a column exists
  async function ensureColumn(table, column, definition) {
    const [rows] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = 'internship_address_book' AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (rows.length === 0) {
      console.log(`Adding column ${column} to ${table}...`);
      await connection.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  // 1. Ensure categories columns
  await ensureColumn('categories', 'icon', 'VARCHAR(50) NULL');
  await ensureColumn('categories', 'is_system', 'BOOLEAN NOT NULL DEFAULT FALSE');
  await ensureColumn('categories', 'is_active', 'BOOLEAN NOT NULL DEFAULT TRUE');

  // 2. Ensure contact_groups columns
  await ensureColumn('contact_groups', 'slug', 'VARCHAR(180) NULL');
  await ensureColumn('contact_groups', 'color_hex', "CHAR(7) NOT NULL DEFAULT '#16A34A'");
  await ensureColumn('contact_groups', 'icon', 'VARCHAR(50) NULL');
  await ensureColumn('contact_groups', 'is_active', 'BOOLEAN NOT NULL DEFAULT TRUE');

  // 3. Ensure contacts columns
  await ensureColumn('contacts', 'organization_id', 'BIGINT UNSIGNED NULL');
  await ensureColumn('contacts', 'date_of_birth', 'DATE NULL');
  await ensureColumn('contacts', 'profile_photo_url', 'VARCHAR(1000) NULL');
  await ensureColumn('contacts', 'preferred_contact_method', "ENUM('PHONE','EMAIL','WHATSAPP','SMS','LINKEDIN','OTHER') NULL");
  await ensureColumn('contacts', 'last_contacted_at', 'DATETIME NULL');

  // 3b. Ensure contact_phones & contact_emails columns
  await ensureColumn('contact_phones', 'is_whatsapp', 'BOOLEAN NOT NULL DEFAULT FALSE');
  await ensureColumn('contact_phones', 'is_verified', 'BOOLEAN NOT NULL DEFAULT FALSE');
  await ensureColumn('contact_emails', 'is_verified', 'BOOLEAN NOT NULL DEFAULT FALSE');

  // 4. Create missing tables
  const createStatements = [
    `CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      full_name VARCHAR(150) NOT NULL,
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('ADMIN', 'EDITOR', 'VIEWER') NOT NULL DEFAULT 'EDITOR',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      last_login_at DATETIME NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_users_email (email),
      KEY idx_users_role_active (role, is_active)
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS organizations (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      legal_name VARCHAR(255) NOT NULL,
      display_name VARCHAR(255) NULL,
      website VARCHAR(500) NULL,
      industry VARCHAR(150) NULL,
      organization_type ENUM(
        'COMPANY', 'STARTUP', 'VENDOR', 'CUSTOMER', 'PARTNER',
        'INVESTOR_FIRM', 'NON_PROFIT', 'GOVERNMENT', 'EDUCATION', 'OTHER'
      ) NOT NULL DEFAULT 'COMPANY',
      gstin VARCHAR(25) NULL,
      notes TEXT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_organizations_legal_name (legal_name),
      KEY idx_organizations_type_active (organization_type, is_active)
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS contact_addresses (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      contact_id BIGINT UNSIGNED NOT NULL,
      address_type ENUM('HOME', 'WORK', 'BILLING', 'SHIPPING', 'OTHER') NOT NULL DEFAULT 'OTHER',
      address_line1 VARCHAR(255) NOT NULL,
      address_line2 VARCHAR(255) NULL,
      landmark VARCHAR(255) NULL,
      city VARCHAR(100) NULL,
      district VARCHAR(100) NULL,
      state VARCHAR(100) NULL,
      country VARCHAR(100) NOT NULL DEFAULT 'India',
      postal_code VARCHAR(20) NULL,
      latitude DECIMAL(10,7) NULL,
      longitude DECIMAL(10,7) NULL,
      is_primary BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_contact_addresses_contact_primary (contact_id, is_primary),
      KEY idx_contact_addresses_location (country, state, city),
      CONSTRAINT fk_contact_addresses_contact
        FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS contact_social_profiles (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      contact_id BIGINT UNSIGNED NOT NULL,
      platform ENUM('LINKEDIN', 'X', 'FACEBOOK', 'INSTAGRAM', 'GITHUB', 'YOUTUBE', 'WEBSITE', 'OTHER') NOT NULL,
      profile_url VARCHAR(1000) NOT NULL,
      username VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_contact_social_contact (contact_id),
      CONSTRAINT fk_contact_social_contact
        FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS custom_field_definitions (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      field_name VARCHAR(100) NOT NULL,
      field_key VARCHAR(100) NOT NULL,
      field_type ENUM('TEXT', 'TEXTAREA', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'MULTI_SELECT', 'URL') NOT NULL DEFAULT 'TEXT',
      options_json JSON NULL,
      is_required BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      display_order INT NOT NULL DEFAULT 0,
      created_by BIGINT UNSIGNED NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_custom_field_definitions_key (field_key),
      KEY idx_custom_field_definitions_active (is_active, display_order)
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS contact_custom_field_values (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      contact_id BIGINT UNSIGNED NOT NULL,
      custom_field_id BIGINT UNSIGNED NOT NULL,
      value_json JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_contact_custom_field_value (contact_id, custom_field_id),
      KEY idx_contact_custom_field_values_field (custom_field_id),
      CONSTRAINT fk_contact_custom_field_values_contact
        FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
      CONSTRAINT fk_contact_custom_field_values_definition
        FOREIGN KEY (custom_field_id) REFERENCES custom_field_definitions(id) ON DELETE CASCADE
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS contact_relationships (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      contact_id BIGINT UNSIGNED NOT NULL,
      related_contact_id BIGINT UNSIGNED NOT NULL,
      relationship_type ENUM(
        'MANAGER', 'REPORTING_TO', 'COLLEAGUE', 'SPOUSE', 'FAMILY', 'FRIEND',
        'MENTOR', 'MENTEE', 'REFERRER', 'REFERRED_BY', 'INVESTOR', 'FOUNDER', 'ASSISTANT', 'OTHER'
      ) NOT NULL,
      notes VARCHAR(500) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_contact_relationships_related (related_contact_id),
      CONSTRAINT fk_contact_relationships_contact
        FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
      CONSTRAINT fk_contact_relationships_related_contact
        FOREIGN KEY (related_contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS contact_activities (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      contact_id BIGINT UNSIGNED NOT NULL,
      activity_type ENUM(
        'NOTE', 'CALL', 'EMAIL', 'WHATSAPP', 'SMS', 'MEETING',
        'TASK', 'REMINDER', 'STATUS_CHANGE', 'CATEGORY_CHANGE', 'GROUP_CHANGE', 'AI_AGENT_ACTION'
      ) NOT NULL,
      subject VARCHAR(255) NULL,
      description TEXT NULL,
      activity_status ENUM('PLANNED', 'COMPLETED', 'CANCELLED', 'FAILED') NOT NULL DEFAULT 'COMPLETED',
      scheduled_for DATETIME NULL,
      completed_at DATETIME NULL,
      created_by BIGINT UNSIGNED NULL,
      assigned_to BIGINT UNSIGNED NULL,
      metadata JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_contact_activities_contact_created (contact_id, created_at),
      KEY idx_contact_activities_schedule (activity_status, scheduled_for),
      CONSTRAINT fk_contact_activities_contact
        FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB;`,

    `CREATE TABLE IF NOT EXISTS contact_merge_audit (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      primary_contact_id BIGINT UNSIGNED NOT NULL,
      merged_contact_id BIGINT UNSIGNED NOT NULL,
      merge_reason VARCHAR(500) NULL,
      merge_confidence DECIMAL(5,2) NULL,
      merged_by BIGINT UNSIGNED NULL,
      approved_by BIGINT UNSIGNED NULL,
      merged_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      backup_snapshot JSON NOT NULL,
      KEY idx_contact_merge_audit_primary (primary_contact_id),
      KEY idx_contact_merge_audit_merged (merged_contact_id)
    ) ENGINE=InnoDB;`
  ];

  for (const stmt of createStatements) {
    await connection.query(stmt);
  }
  console.log('Advanced tables created or verified.');

  // 5. Seed categories
  const categoriesToSeed = [
    ['Lead', 'lead', 'Potential business lead', '#2563EB', 1],
    ['Customer', 'customer', 'Existing customer', '#16A34A', 1],
    ['Vendor', 'vendor', 'Supplier or service provider', '#EA580C', 1],
    ['Partner', 'partner', 'Business or strategic partner', '#7C3AED', 1],
    ['Investor', 'investor', 'Investor or investment contact', '#CA8A04', 1],
    ['Mentor', 'mentor', 'Advisor or mentor', '#0891B2', 1],
    ['Employee', 'employee', 'Internal employee', '#4F46E5', 1],
    ['Personal', 'personal', 'Personal contact', '#DB2777', 1],
    ['Community', 'community', 'Community member or organizer', '#0F766E', 1]
  ];

  for (const [name, slug, desc, color, isSys] of categoriesToSeed) {
    const [existing] = await connection.query('SELECT id FROM categories WHERE slug = ? OR name = ?', [slug, name]);
    if (existing.length === 0) {
      await connection.query(
        'INSERT INTO categories (name, slug, description, color_hex, is_system) VALUES (?, ?, ?, ?, ?)',
        [name, slug, desc, color, isSys]
      );
    }
  }

  // 6. Seed groups
  const groupsToSeed = [
    ['MyBlocks Leads', 'myblocks-leads', 'All active MyBlocks leads', 'MANUAL', '#2563EB', null],
    ['Kerala Startup Network', 'kerala-startup-network', 'Startup founders, operators, investors, and ecosystem contacts', 'MANUAL', '#16A34A', null],
    ['VIP Contacts', 'vip-contacts', 'Contacts with VIP priority', 'SMART', '#CA8A04', JSON.stringify({ priority: 'VIP', is_active: true, deleted_at_is_null: true })]
  ];

  for (const [name, slug, desc, type, color, rules] of groupsToSeed) {
    const [existing] = await connection.query('SELECT id FROM contact_groups WHERE group_name = ?', [name]);
    if (existing.length === 0) {
      await connection.query(
        'INSERT INTO contact_groups (group_name, slug, description, group_type, color_hex, filter_rules) VALUES (?, ?, ?, ?, ?, ?)',
        [name, slug, desc, type, color, rules]
      );
    } else {
      // update slug & filter_rules if empty
      await connection.query(
        'UPDATE contact_groups SET slug = COALESCE(slug, ?), filter_rules = COALESCE(filter_rules, ?) WHERE id = ?',
        [slug, rules, existing[0].id]
      );
    }
  }

  // 7. Seed demo user if none exists
  const [userCount] = await connection.query('SELECT COUNT(*) as cnt FROM users');
  if (userCount[0].cnt === 0) {
    await connection.query(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES 
       ('Intern Admin', 'admin@addressbook.internal', 'hash_admin_secret', 'ADMIN'),
       ('Intern User', 'editor@addressbook.internal', 'hash_editor_secret', 'EDITOR')`
    );
  }

  // 8. Add sample phone and activity to existing contacts if missing
  const [contacts] = await connection.query('SELECT id, display_name FROM contacts WHERE deleted_at IS NULL');
  for (const contact of contacts) {
    const [phones] = await connection.query('SELECT id FROM contact_phones WHERE contact_id = ?', [contact.id]);
    if (phones.length === 0) {
      const dummyPhone = `98480${String(10000 + contact.id).slice(-5)}`;
      await connection.query(
        `INSERT IGNORE INTO contact_phones (contact_id, country_code, phone_number, phone_type, is_primary, is_whatsapp)
         VALUES (?, '+91', ?, 'MOBILE', 1, 1)`,
        [contact.id, dummyPhone]
      );
    }

    const [emails] = await connection.query('SELECT id FROM contact_emails WHERE contact_id = ?', [contact.id]);
    if (emails.length === 0) {
      const dummyEmail = `${contact.display_name.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`;
      await connection.query(
        `INSERT IGNORE INTO contact_emails (contact_id, email, email_type, is_primary)
         VALUES (?, ?, 'WORK', 1)`,
        [contact.id, dummyEmail]
      );
    }
  }

  console.log('Database migration & seeding completed successfully!');
  await connection.end();
}

run().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
