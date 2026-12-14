# Technical Requirements Document (TRD)
## Project: Address Book Management System
**Application Name:** `internship_address_book`  
**Architecture:** 3-Tier Web Application (React SPA + Express REST API + MySQL 8.0+)  

---

### 1. Architectural Overview

```mermaid
flowchart LR
    subgraph Client["Frontend (React + Vite)"]
        UI["Address Book UI\n(Lucide Icons + Responsive CSS)"]
        State["State Manager\n(React Hooks / Fetch API)"]
    end

    subgraph Server["Backend (Node.js + Express)"]
        Router["REST API Router\n(/api/contacts, /api/categories, /api/groups)"]
        Pool["mysql2 Connection Pool\n(Promise-based)"]
    end

    subgraph Database["Database (MySQL 8.0+)"]
        DB[("internship_address_book\n(InnoDB Engine, utf8mb4)")]
    end

    UI --> State
    State -- HTTP JSON --> Router
    Router --> Pool
    Pool -- SQL Queries --> DB
```

---

### 2. Database Design & Relational Model

#### 2.1 Core Entities & Schema
The database runs on **MySQL 8.0+** using the `InnoDB` storage engine with `utf8mb4` encoding.

- **`contacts`**: Master contact profile (`id`, `first_name`, `last_name`, `display_name`, `job_title`, `organization_name`, `organization_id`, `priority`, `is_favorite`, `notes`, `deleted_at`, `created_at`, `updated_at`).
  - Indexing: `FULLTEXT KEY ft_contacts_search (first_name, middle_name, last_name, display_name, job_title, department, notes)`.
  - Soft Deletion: Enforced by checking `WHERE deleted_at IS NULL`.
- **`organizations`**: Company profiles (`id`, `legal_name`, `display_name`, `website`, `industry`, `organization_type`).
- **`contact_emails`**: 1-to-N normalized emails (`id`, `contact_id`, `email`, `email_type`, `is_primary`).
- **`contact_phones`**: 1-to-N normalized phone numbers (`id`, `contact_id`, `country_code`, `phone_number`, `phone_type`, `is_primary`, `is_whatsapp`).
- **`contact_addresses`**: 1-to-N addresses (`id`, `contact_id`, `address_type`, `address_line1`, `city`, `state`, `country`, `postal_code`, `latitude`, `longitude`).
- **`categories`**: Contact classifications (`id`, `name`, `slug`, `color_hex`, `is_system`).
- **`contact_category_map`**: Many-to-Many junction (`contact_id`, `category_id`).
- **`contact_groups`**: Groups table supporting `MANUAL` and `SMART` types with `filter_rules` stored as `JSON`.
- **`contact_group_members`**: Junction table for manual group memberships (`group_id`, `contact_id`).
- **`contact_activities`**: Timeline of interactions (`id`, `contact_id`, `activity_type`, `subject`, `description`, `activity_status`, `scheduled_for`).
- **`contact_merge_audit`**: Reversible deduplication history (`id`, `primary_contact_id`, `merged_contact_id`, `backup_snapshot`).

---

### 3. RESTful API Specification

| Method | Endpoint | Description | Query / Body Parameters |
|---|---|---|---|
| `GET` | `/api/health` | Service health & MySQL connection | None |
| `GET` | `/api/contacts` | Paginated & filtered contacts list | `search`, `category_id`, `group_id`, `priority`, `is_favorite`, `page`, `limit` |
| `GET` | `/api/contacts/:id` | Full contact details (emails, phones, etc.) | Route param `:id` |
| `POST` | `/api/contacts` | Create a new contact | JSON `{ first_name, last_name, job_title, organization_name, priority, emails, phones, category_ids, notes }` |
| `PUT` | `/api/contacts/:id` | Update an existing contact | JSON body with updated fields |
| `PATCH` | `/api/contacts/:id/favorite` | Toggle favorite flag | None |
| `DELETE` | `/api/contacts/:id` | Soft delete contact | Route param `:id` |
| `GET` | `/api/categories` | List all active categories | None |
| `POST` | `/api/categories` | Create custom category | JSON `{ name, color_hex, description }` |
| `GET` | `/api/groups` | List all groups (manual & smart) | None |
| `POST` | `/api/groups` | Create group | JSON `{ group_name, description, group_type, color_hex, filter_rules }` |
| `POST` | `/api/groups/:id/contacts` | Add contact to group | JSON `{ contact_id }` |
| `GET` | `/api/contacts/:id/activities` | Contact activity timeline | Route param `:id` |
| `POST` | `/api/contacts/:id/activities` | Log new activity | JSON `{ activity_type, subject, description, activity_status }` |
| `GET` | `/api/duplicates` | Potential duplicate candidates | None |
| `POST` | `/api/contacts/merge` | Merge two duplicate contacts | JSON `{ primary_id, secondary_id, merge_reason }` |

---

### 4. Advanced Technical Implementation Details

#### 4.1 Natural Language Full-Text Search
Full-text search queries execute using MySQL natural language mode with fallback to prefix wildcard matching:
```sql
SELECT c.*, 
       MATCH(c.first_name, c.middle_name, c.last_name, c.display_name, c.job_title, c.department, c.notes) 
       AGAINST (? IN NATURAL LANGUAGE MODE) AS relevance
FROM contacts c
WHERE c.deleted_at IS NULL
  AND MATCH(c.first_name, c.middle_name, c.last_name, c.display_name, c.job_title, c.department, c.notes) 
      AGAINST (? IN NATURAL LANGUAGE MODE)
ORDER BY relevance DESC;
```

#### 4.2 Dynamic Smart Groups Evaluation
For smart groups (e.g. `VIP Contacts`), the backend parses the `filter_rules` JSON stored in `contact_groups.filter_rules` (e.g., `{"priority": "VIP"}`) and dynamically builds the SQL condition:
```sql
SELECT c.* FROM contacts c
WHERE c.deleted_at IS NULL
  AND c.priority = 'VIP';
```

#### 4.3 Soft Deletion & Audit Trail
Soft deletion marks `deleted_at = CURRENT_TIMESTAMP` and sets `is_active = FALSE`. The record remains in the database for compliance and deduplication checks, but is excluded from regular user queries:
```sql
UPDATE contacts 
SET deleted_at = CURRENT_TIMESTAMP, is_active = 0 
WHERE id = ? AND deleted_at IS NULL;
```

---

### 5. Frontend Architecture & State
- **Framework:** React 19 + Vite.
- **Styling:** CSS variables, responsive grid layout, accessible color contrast.
- **Iconography:** `lucide-react` for standard UI symbols (Phone, Mail, Building, Tag, Star, Trash, Edit, Plus, Search).
- **Communication:** Standard `fetch` wrapper with unified error handling and state alerts.
