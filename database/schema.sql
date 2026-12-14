-- =====================================================================
-- DATABASE SCHEMA: Address Book Management System
-- Database: internship_address_book
-- Tech Stack: MySQL 8.0+ / Node.js Express / React
-- =====================================================================

CREATE DATABASE IF NOT EXISTS internship_address_book
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE internship_address_book;

-- 1. Users table (Authentication & Roles)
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

-- 2. Organizations table (Companies & Institutions)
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

-- 3. Categories table (Contact Classifications)
CREATE TABLE IF NOT EXISTS categories (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  description VARCHAR(500) NULL,
  color_hex CHAR(7) NOT NULL DEFAULT '#2563EB',
  icon VARCHAR(50) NULL,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_categories_name (name),
  UNIQUE KEY uq_categories_slug (slug),
  KEY idx_categories_active (is_active)
) ENGINE=InnoDB;

-- 4. Contact Groups table (Manual & Smart collections)
CREATE TABLE IF NOT EXISTS contact_groups (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  group_name VARCHAR(150) NOT NULL,
  slug VARCHAR(180) NULL,
  description VARCHAR(1000) NULL,
  group_type ENUM('MANUAL', 'SMART', 'SYSTEM') NOT NULL DEFAULT 'MANUAL',
  color_hex CHAR(7) NOT NULL DEFAULT '#16A34A',
  icon VARCHAR(50) NULL,
  filter_rules JSON NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_contact_groups_name (group_name),
  KEY idx_contact_groups_type_active (group_type, is_active)
) ENGINE=InnoDB;

-- 5. Contacts Core Table
CREATE TABLE IF NOT EXISTS contacts (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100) NULL,
  last_name VARCHAR(100) NULL,
  display_name VARCHAR(255) NOT NULL,
  job_title VARCHAR(150) NULL,
  department VARCHAR(150) NULL,
  organization_name VARCHAR(255) NULL,
  organization_id BIGINT UNSIGNED NULL,
  date_of_birth DATE NULL,
  profile_photo_url VARCHAR(1000) NULL,
  notes TEXT NULL,
  priority ENUM('LOW', 'MEDIUM', 'HIGH', 'VIP') NOT NULL DEFAULT 'MEDIUM',
  preferred_contact_method ENUM('PHONE', 'EMAIL', 'WHATSAPP', 'SMS', 'LINKEDIN', 'OTHER') NULL,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at DATETIME NULL,
  last_contacted_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  KEY idx_contacts_org (organization_id),
  KEY idx_contacts_priority (priority),
  KEY idx_contacts_favorite_active (is_favorite, is_active),
  KEY idx_contacts_deleted_at (deleted_at),
  KEY idx_contacts_display_name (display_name),

  FULLTEXT KEY ft_contacts_search (
    first_name, middle_name, last_name, display_name, job_title, department, notes
  ),

  CONSTRAINT fk_contacts_organization
    FOREIGN KEY (organization_id) REFERENCES organizations(id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

-- 6. Contact Emails (Multiple emails per contact)
CREATE TABLE IF NOT EXISTS contact_emails (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  contact_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(255) NOT NULL,
  email_type ENUM('PERSONAL', 'WORK', 'OTHER') NOT NULL DEFAULT 'WORK',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  KEY idx_contact_emails_contact_primary (contact_id, is_primary),
  CONSTRAINT fk_contact_emails_contact
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Contact Phones (Multiple phones with WhatsApp support)
CREATE TABLE IF NOT EXISTS contact_phones (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  contact_id BIGINT UNSIGNED NOT NULL,
  country_code VARCHAR(10) NOT NULL DEFAULT '+91',
  phone_number VARCHAR(30) NOT NULL,
  phone_type ENUM('MOBILE', 'WORK', 'HOME', 'WHATSAPP', 'LANDLINE', 'OTHER') NOT NULL DEFAULT 'MOBILE',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_whatsapp BOOLEAN NOT NULL DEFAULT FALSE,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  KEY idx_contact_phones_contact_primary (contact_id, is_primary),
  CONSTRAINT fk_contact_phones_contact
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Contact Addresses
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

-- 9. Contact Social Profiles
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

-- 10. Contact <-> Categories Many-to-Many
CREATE TABLE IF NOT EXISTS contact_category_map (
  contact_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (contact_id, category_id),
  KEY idx_contact_category_map_category (category_id),
  CONSTRAINT fk_contact_category_map_contact
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
  CONSTRAINT fk_contact_category_map_category
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. Contact <-> Groups Many-to-Many
CREATE TABLE IF NOT EXISTS contact_group_members (
  group_id BIGINT UNSIGNED NOT NULL,
  contact_id BIGINT UNSIGNED NOT NULL,
  added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (group_id, contact_id),
  KEY idx_contact_group_members_contact (contact_id),
  CONSTRAINT fk_contact_group_members_group
    FOREIGN KEY (group_id) REFERENCES contact_groups(id) ON DELETE CASCADE,
  CONSTRAINT fk_contact_group_members_contact
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 12. Custom Field Definitions
CREATE TABLE IF NOT EXISTS custom_field_definitions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  field_name VARCHAR(100) NOT NULL,
  field_key VARCHAR(100) NOT NULL,
  field_type ENUM('TEXT', 'TEXTAREA', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'MULTI_SELECT', 'URL') NOT NULL DEFAULT 'TEXT',
  options_json JSON NULL,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_custom_field_definitions_key (field_key),
  KEY idx_custom_field_definitions_active (is_active, display_order)
) ENGINE=InnoDB;

-- 13. Contact Custom Field Values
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

-- 14. Contact Relationships (Graph)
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

-- 15. Contact Activity Timeline (Calls, Notes, Meetings, Tasks, AI)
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

-- 16. Contact Merge Audit (Reversible Deduplication)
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

-- 17. AI Agent Runs & Step Logs
CREATE TABLE IF NOT EXISTS agent_runs (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  run_id VARCHAR(64) NOT NULL UNIQUE,
  agent_name VARCHAR(100) NOT NULL,
  trigger_type VARCHAR(50) NOT NULL DEFAULT 'manual',
  status ENUM('running', 'completed', 'failed') NOT NULL DEFAULT 'running',
  request_text TEXT NOT NULL,
  result_summary JSON NULL,
  error_message TEXT NULL,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS agent_steps (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  run_id VARCHAR(64) NOT NULL,
  step_number INT NOT NULL,
  agent_role VARCHAR(100) NOT NULL,
  action_name VARCHAR(100) NOT NULL,
  status VARCHAR(50) NOT NULL,
  input_summary TEXT NULL,
  output_summary JSON NULL,
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_agent_steps_run (run_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS agent_approvals (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  run_id VARCHAR(64) NOT NULL,
  action_name VARCHAR(100) NOT NULL,
  action_details JSON NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  requested_by VARCHAR(100) NOT NULL DEFAULT 'AI_AGENT',
  reviewed_by VARCHAR(100) NULL,
  requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME NULL
) ENGINE=InnoDB;
