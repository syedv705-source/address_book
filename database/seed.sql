-- =====================================================================
-- SEED DATA: Address Book Management System
-- =====================================================================

USE internship_address_book;

-- 1. Seed Users
INSERT IGNORE INTO users (id, full_name, email, password_hash, role) VALUES
  (1, 'Intern Admin', 'admin@addressbook.internal', 'hash_admin_secret', 'ADMIN'),
  (2, 'Intern Reviewer', 'reviewer@addressbook.internal', 'hash_reviewer_secret', 'EDITOR');

-- 2. Seed Categories
INSERT IGNORE INTO categories (id, name, slug, description, color_hex, is_system) VALUES
  (1, 'Lead', 'lead', 'Potential business lead', '#2563EB', TRUE),
  (2, 'Customer', 'customer', 'Existing paying customer', '#16A34A', TRUE),
  (3, 'Vendor', 'vendor', 'Supplier or external service provider', '#EA580C', TRUE),
  (4, 'Partner', 'partner', 'Business or strategic partner', '#7C3AED', TRUE),
  (5, 'Investor', 'investor', 'Investor or venture contact', '#CA8A04', TRUE),
  (6, 'Mentor', 'mentor', 'Advisor, counselor or coach', '#0891B2', TRUE),
  (7, 'Employee', 'employee', 'Internal team employee', '#4F46E5', TRUE),
  (8, 'Personal', 'personal', 'Personal & family contact', '#DB2777', TRUE),
  (9, 'Community', 'community', 'Community member or organizer', '#0F766E', TRUE);

-- 3. Seed Organizations
INSERT IGNORE INTO organizations (id, legal_name, display_name, website, industry, organization_type) VALUES
  (1, 'MyBlocks Innovations Pvt Ltd', 'MyBlocks', 'https://myblocks.internal', 'Software Development', 'STARTUP'),
  (2, 'Kerala Startup Mission', 'KSUM', 'https://startupmission.kerala.gov.in', 'Government & Ecosystem', 'GOVERNMENT'),
  (3, 'ABC Technologies Inc', 'ABC Tech', 'https://abctech.example.com', 'Cloud Infrastructure', 'COMPANY');

-- 4. Seed Groups
INSERT IGNORE INTO contact_groups (id, group_name, slug, description, group_type, color_hex, filter_rules) VALUES
  (1, 'MyBlocks Leads', 'myblocks-leads', 'All active MyBlocks prospective leads', 'MANUAL', '#2563EB', NULL),
  (2, 'Kerala Startup Network', 'kerala-startup-network', 'Startup founders, operators, investors, and ecosystem contacts', 'MANUAL', '#16A34A', NULL),
  (3, 'VIP Contacts', 'vip-contacts', 'Contacts with VIP priority', 'SMART', '#CA8A04', '{"priority": "VIP", "is_active": true, "deleted_at_is_null": true}');
