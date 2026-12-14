# Intern Assignments Setup & Instruction Handbook
## Tech Stack: MySQL (Local) | Node.js (Express) | React | No-Code/HeidiSQL

Welcome to the Engineering Internship Batch! This guide outlines the prerequisites, standard database setup, and workflows for your capstone assignments.

---

### 1. Prerequisites
Each intern must have the following installed locally:
1. **Node.js (LTS version 20+)** – Verify with `node -v`
2. **npm** (comes with Node) – Verify with `npm -v`
3. **MySQL Server (8.0+)** – Community Server running on `localhost:3306`
4. **HeidiSQL / MySQL Workbench / DBeaver** – GUI database tool to visually manage tables
5. **VS Code** with the Antigravity assistant

---

### 2. Dedicated Local Databases per Assignment
Every project requires its own separate MySQL database:

```sql
-- Open MySQL CLI or HeidiSQL and execute:
CREATE DATABASE internship_address_book CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE internship_library      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE internship_payroll      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE internship_accounting   CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

---

### 3. Project Structure Standard
For each assignment, maintain this uniform directory structure:
```text
internship_<app_name>/
  backend/
    .env
    db.js
    server.js
    package.json
  frontend/
    frontend/
      src/
        App.jsx
        App.css
        main.jsx
      index.html
      package.json
  database/
    schema.sql
    seed.sql
  docs/
    BRD_<app_name>.md
    TRD_<app_name>.md
```

---

### 4. Assignment 1: Address Book Management
- **Database:** `internship_address_book`
- **Focus:** 3NF normalization, multiple emails/phones, full-text search, manual & smart groups, category tagging, activity logs, and AI duplicate detection.
- **Documentation:**
  - [docs/BRD_address_book.md](file:///c:/Users/dudek/OneDrive/Desktop/vs%20code/address_book/docs/BRD_address_book.md)
  - [docs/TRD_address_book.md](file:///c:/Users/dudek/OneDrive/Desktop/vs%20code/address_book/docs/TRD_address_book.md)
  - [database/schema.sql](file:///c:/Users/dudek/OneDrive/Desktop/vs%20code/address_book/database/schema.sql)

---

### 5. Assignment 2: Library Management System
- **Database:** `internship_library`
- **Core Entities:** `books`, `members`, `borrowings`.
- **Key Logic:** Check available book copies before issuing; enforce max 3 books per member; compute overdue fines upon return.

---

### 6. Assignment 3: Payroll Management System
- **Database:** `internship_payroll`
- **Core Entities:** `employees`, `salary_structures`, `payroll_months`, `payslips`.
- **Key Logic:** Monthly payroll run (`net_salary = basic + allowances - deductions`), prevention of duplicate monthly payslips per employee.

---

### 7. Assignment 4: Accounting System (Basic)
- **Database:** `internship_accounting`
- **Core Entities:** `accounts`, `journal_entries`, `journal_lines`.
- **Key Logic:** Double-entry bookkeeping rule enforcement (`SUM(debit) == SUM(credit)`), ledger generation, Trial Balance and P&L reports.
