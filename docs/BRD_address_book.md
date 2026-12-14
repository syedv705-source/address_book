# Business Requirements Document (BRD)
## Project: Address Book Management System
**Target Batch:** Software Engineering Interns  
**Stack:** MySQL 8.0+ | Node.js (Express) | React (Vite) | Low-Code/HeidiSQL  
**Database:** `internship_address_book` (Local MySQL instance)  

---

### 1. Executive Summary
The Address Book Management System is a centralized directory designed to organize, search, and manage individual and organizational contacts. It serves as an end-to-end full-stack capstone assignment for new interns, bridging normalized relational database design, high-performance REST APIs, full-text searching, categorization, and an interactive React frontend.

---

### 2. Business Objectives
1. **Practical Relational Mastery:** Teach interns normalization (1NF through 3NF), foreign key cascades, many-to-many associations, JSON fields, and full-text indexing in MySQL.
2. **Contact Lifecycle Management:** Enable contact creation, enriched communication details (multiple phone numbers, WhatsApp, multiple emails, physical addresses), and history tracking.
3. **Auditable Intelligence:** Implement smart group filters, soft-deletion recovery, duplicate detection, and contact merge auditing.
4. **No-Code / Low-Code Integration:** Mandate visual schema exploration and testing through tools like HeidiSQL, NocoDB, or Antigravity before or alongside writing code.

---

### 3. Scope of Work

#### In Scope:
- **Core Contacts:** Create, Read, Update, Soft Delete contacts with name, title, department, organization, notes, priority (`LOW`, `MEDIUM`, `HIGH`, `VIP`), and favorite status.
- **Multi-channel Contact Information:**
  - Multiple emails with primary designation and type (`WORK`, `PERSONAL`, `OTHER`).
  - Multiple phone numbers with country code, WhatsApp flag, and type (`MOBILE`, `WORK`, `HOME`).
  - Addresses with street, city, state, country, postal code, and lat/long coordinates.
- **Categorization & Tagging:** Dynamic categories with custom hex color badges (e.g., `Lead`, `Customer`, `Vendor`, `Investor`, `Partner`).
- **Groups:**
  - *Manual Groups:* Static list of assigned contacts.
  - *Smart Groups:* Dynamic rule-based groups evaluated via JSON filter rules (e.g., all `VIP` priority contacts).
- **Search & Filtering:**
  - Natural language Full-Text Search (`MATCH...AGAINST`) across names, job titles, departments, and notes.
  - Multi-attribute filtering by category, group, priority, and favorite status.
- **Activity Timeline:** Log and view communication interactions (Calls, Emails, Meetings, Notes, Tasks).
- **Duplicate Detection & Safe Merge:** AI/Algorithmic duplicate name/email/phone suggestions with reversible merge audit records.

#### Out of Scope (Advanced / Future):
- Direct VoIP dialer integration or native email dispatching (SMTP).
- Complex OAuth2 single-sign-on (SSO).

---

### 4. Functional Requirements (FR)

| ID | Requirement | Description |
|---|---|---|
| **FR1** | Contact Creation | User can register a contact with first/last names, job title, company, priority, phone numbers, and emails. |
| **FR2** | Contact Directory & Pagination | Paginated list of contacts with sorting by recent, name, or priority. |
| **FR3** | Multi-faceted Search | Instant search supporting full-text query matching and tag/category filtering under 200ms. |
| **FR4** | Multi-channel Management | Add/edit multiple phones and emails per contact; designate primary communication channels. |
| **FR5** | Group Assignment | Assign contacts to manual groups or evaluate dynamic membership in smart groups. |
| **FR6** | Category Badging | Assign multiple categories to a contact with visual color-coded badges. |
| **FR7** | Activity Timeline | Add notes, phone logs, and meetings to a contact's activity stream. |
| **FR8** | Soft Deletion | Deleting a contact sets `deleted_at = NOW()` and `is_active = FALSE`, preserving history and enabling recovery. |
| **FR9** | Duplicate Detection | System detects duplicate candidates based on normalized names, phone numbers, or emails. |

---

### 5. Non-Functional Requirements (NFR)
- **NFR1 - Query Performance:** Search queries must complete in < 200 ms on datasets up to 25,000 records using MySQL `FULLTEXT` indexing.
- **NFR2 - Data Integrity:** Foreign keys enforce referential integrity (`ON DELETE CASCADE` for secondary channels, `ON DELETE SET NULL` for organizations).
- **NFR3 - Modular Architecture:** Strict separation between Controller, Routing, Database Pool, and Frontend UI Components.
- **NFR4 - Responsive UI:** React SPA must provide seamless desktop and mobile viewport rendering.
- **NFR5 - Security:** Parameterized SQL queries on all endpoints to prevent SQL injection.

---

### 6. Stakeholders & Roles
- **Interns:** Primary developers implementing schema, backend endpoints, and React components.
- **Tech Leads / Mentors:** Code review, architecture validation, demo evaluation.
- **Internal Users:** End-users benefiting from organized company contacts.
