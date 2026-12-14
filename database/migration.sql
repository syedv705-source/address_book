-- Migration script to add advanced tables and seed values to internship_address_book
USE internship_address_book;

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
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
) ENGINE=InnoDB;

-- 2. Organizations table
CREATE TABLE IF NOT EXISTS organizations (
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
  KEY idx_organizations_type_active (organization_type, is_active),
  KEY idx_organizations_industry (industry)
) ENGINE=InnoDB;

-- 3. Contact addresses
CREATE TABLE IF NOT EXISTS contact_addresses (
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
) ENGINE=InnoDB;

-- 4. Social profiles
CREATE TABLE IF NOT EXISTS contact_social_profiles (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  contact_id BIGINT UNSIGNED NOT NULL,
  platform ENUM('LINKEDIN', 'X', 'FACEBOOK', 'INSTAGRAM', 'GITHUB', 'YOUTUBE', 'WEBSITE', 'OTHER') NOT NULL,
  profile_url VARCHAR(1000) NOT NULL,
  username VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_contact_social_contact (contact_id),
  CONSTRAINT fk_contact_social_contact
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Custom field definitions
CREATE TABLE IF NOT EXISTS custom_field_definitions (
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
) ENGINE=InnoDB;

-- 6. Contact custom field values
CREATE TABLE IF NOT EXISTS contact_custom_field_values (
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
) ENGINE=InnoDB;

-- 7. Contact relationships
CREATE TABLE IF NOT EXISTS contact_relationships (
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
) ENGINE=InnoDB;

-- 8. Contact activity timeline
CREATE TABLE IF NOT EXISTS contact_activities (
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
) ENGINE=InnoDB;

-- 9. Contact merge audit
CREATE TABLE IF NOT EXISTS contact_merge_audit (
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
) ENGINE=InnoDB;

-- Seed default categories if not present
INSERT IGNORE INTO categories (name, slug, description, color_hex, is_system) VALUES
  ('Lead', 'lead', 'Potential business lead', '#2563EB', TRUE),
  ('Customer', 'customer', 'Existing customer', '#16A34A', TRUE),
  ('Vendor', 'vendor', 'Supplier or service provider', '#EA580C', TRUE),
  ('Partner', 'partner', 'Business or strategic partner', '#7C3AED', TRUE),
  ('Investor', 'investor', 'Investor or investment contact', '#CA8A04', TRUE),
  ('Mentor', 'mentor', 'Advisor or mentor', '#0891B2', TRUE),
  ('Employee', 'employee', 'Internal employee', '#4F46E5', TRUE),
  ('Personal', 'personal', 'Personal contact', '#DB2777', TRUE),
  ('Community', 'community', 'Community member or organizer', '#0F766E', TRUE);

-- Seed default groups
INSERT IGNORE INTO contact_groups (group_name, slug, description, group_type, color_hex) VALUES
  ('MyBlocks Leads', 'myblocks-leads', 'All active MyBlocks leads', 'MANUAL', '#2563EB'),
  ('Kerala Startup Network', 'kerala-startup-network', 'Startup founders, operators, investors, and ecosystem contacts', 'MANUAL', '#16A34A'),
  ('VIP Contacts', 'vip-contacts', 'Contacts with VIP priority', 'SMART', '#CA8A04');

UPDATE contact_groups
SET filter_rules = JSON_OBJECT('priority', 'VIP', 'is_active', true, 'deleted_at_is_null', true)
WHERE slug = 'vip-contacts';
