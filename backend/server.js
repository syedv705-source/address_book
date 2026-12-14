const express = require("express");
const cors = require("cors");
require("dotenv").config();
const pool = require("./db");

const app = express();

app.use(cors());
app.use(express.json());

// =====================================================================
// 1. HEALTH CHECK & DB STATUS
// =====================================================================
app.get("/api/health", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT DATABASE() AS db, VERSION() AS mysql_version"
    );

    res.json({
      message: "Backend connected to MySQL",
      database: rows[0].db,
      mysqlVersion: rows[0].mysql_version
    });
  } catch (error) {
    console.error("Health check error:", error.message);
    res.status(500).json({ error: "Database connection failed: " + error.message });
  }
});

// =====================================================================
// 2. CONTACTS CRUD & SEARCH & FILTERING
// =====================================================================

// Retrieve contacts with search, category, group, priority, favorite filters
app.get("/api/contacts", async (req, res) => {
  try {
    const {
      search,
      category_id,
      group_id,
      priority,
      is_favorite,
      page = 1,
      limit = 50
    } = req.query;

    const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
    const params = [];
    let whereClauses = ["c.deleted_at IS NULL"];

    // Priority filter
    if (priority && ["LOW", "MEDIUM", "HIGH", "VIP"].includes(priority)) {
      whereClauses.push("c.priority = ?");
      params.push(priority);
    }

    // Favorite filter
    if (is_favorite === "true" || is_favorite === "1") {
      whereClauses.push("c.is_favorite = 1");
    }

    // Category filter
    if (category_id && parseInt(category_id, 10) > 0) {
      whereClauses.push(`c.id IN (
        SELECT contact_id FROM contact_category_map WHERE category_id = ?
      )`);
      params.push(parseInt(category_id, 10));
    }

    // Group filter (Manual or Smart)
    if (group_id && parseInt(group_id, 10) > 0) {
      const [groupRows] = await pool.execute(
        "SELECT id, group_type, filter_rules FROM contact_groups WHERE id = ?",
        [group_id]
      );

      if (groupRows.length > 0) {
        const group = groupRows[0];
        if (group.group_type === "SMART" && group.filter_rules) {
          try {
            const rules = typeof group.filter_rules === "string" 
              ? JSON.parse(group.filter_rules) 
              : group.filter_rules;

            if (rules.priority) {
              whereClauses.push("c.priority = ?");
              params.push(rules.priority);
            }
          } catch (e) {
            console.error("Error parsing smart group rules:", e);
          }
        } else {
          whereClauses.push(`c.id IN (
            SELECT contact_id FROM contact_group_members WHERE group_id = ?
          )`);
          params.push(parseInt(group_id, 10));
        }
      }
    }

    // Search query: Full-text search or wildcard
    if (search && search.trim()) {
      const q = search.trim();
      whereClauses.push(`(
        c.display_name LIKE ? OR
        c.job_title LIKE ? OR
        c.organization_name LIKE ? OR
        c.notes LIKE ? OR
        EXISTS (SELECT 1 FROM contact_emails ce WHERE ce.contact_id = c.id AND ce.email LIKE ?) OR
        EXISTS (SELECT 1 FROM contact_phones cp WHERE cp.contact_id = c.id AND cp.phone_number LIKE ?)
      )`);
      const likeTerm = `%${q}%`;
      params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    // Total count for pagination
    const [countResult] = await pool.query(
      `SELECT COUNT(DISTINCT c.id) AS total FROM contacts c ${whereSql}`,
      params
    );
    const totalCount = countResult[0]?.total || 0;

    // Fetch contacts
    const sql = `
      SELECT 
        c.id, c.first_name, c.middle_name, c.last_name, c.display_name,
        c.job_title, c.department, c.organization_name, c.priority,
        c.is_favorite, c.notes, c.created_at, c.updated_at,
        (
          SELECT ce.email FROM contact_emails ce 
          WHERE ce.contact_id = c.id 
          ORDER BY ce.is_primary DESC, ce.id ASC LIMIT 1
        ) AS primary_email,
        (
          SELECT cp.phone_number FROM contact_phones cp 
          WHERE cp.contact_id = c.id 
          ORDER BY cp.is_primary DESC, cp.id ASC LIMIT 1
        ) AS primary_phone,
        (
          SELECT cp.is_whatsapp FROM contact_phones cp 
          WHERE cp.contact_id = c.id 
          ORDER BY cp.is_primary DESC, cp.id ASC LIMIT 1
        ) AS is_whatsapp
      FROM contacts c
      ${whereSql}
      ORDER BY c.is_favorite DESC, c.id DESC
      LIMIT ? OFFSET ?
    `;

    const queryParams = [...params, parseInt(limit, 10), offset];
    const [contacts] = await pool.query(sql, queryParams);

    // Fetch category tags for these contacts
    if (contacts.length > 0) {
      const contactIds = contacts.map(c => c.id);
      const [categoryRows] = await pool.query(
        `SELECT m.contact_id, cat.id, cat.name, cat.slug, cat.color_hex
         FROM contact_category_map m
         JOIN categories cat ON cat.id = m.category_id
         WHERE m.contact_id IN (?)`,
        [contactIds]
      );

      const categoryMap = {};
      categoryRows.forEach(row => {
        if (!categoryMap[row.contact_id]) categoryMap[row.contact_id] = [];
        categoryMap[row.contact_id].push({
          id: row.id,
          name: row.name,
          slug: row.slug,
          color_hex: row.color_hex
        });
      });

      contacts.forEach(c => {
        c.categories = categoryMap[c.id] || [];
      });
    }

    res.json({
      contacts,
      total: totalCount,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10)
    });
  } catch (error) {
    console.error("Get contacts error:", error);
    res.status(500).json({ error: "Could not retrieve contacts: " + error.message });
  }
});

// Retrieve single contact with all details (emails, phones, addresses, categories, activities)
app.get("/api/contacts/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const [contacts] = await pool.execute(
      "SELECT * FROM contacts WHERE id = ? AND deleted_at IS NULL",
      [id]
    );

    if (contacts.length === 0) {
      return res.status(404).json({ error: "Contact not found." });
    }

    const contact = contacts[0];

    // Fetch emails, phones, addresses, categories, activities in parallel
    const [
      [emails],
      [phones],
      [addresses],
      [categories],
      [groups],
      [activities]
    ] = await Promise.all([
      pool.execute("SELECT * FROM contact_emails WHERE contact_id = ? ORDER BY is_primary DESC, id ASC", [id]),
      pool.execute("SELECT * FROM contact_phones WHERE contact_id = ? ORDER BY is_primary DESC, id ASC", [id]),
      pool.execute("SELECT * FROM contact_addresses WHERE contact_id = ? ORDER BY is_primary DESC, id ASC", [id]),
      pool.execute(
        `SELECT c.id, c.name, c.slug, c.color_hex 
         FROM categories c 
         JOIN contact_category_map m ON m.category_id = c.id 
         WHERE m.contact_id = ?`,
        [id]
      ),
      pool.execute(
        `SELECT g.id, g.group_name, g.group_type 
         FROM contact_groups g 
         JOIN contact_group_members gm ON gm.group_id = g.id 
         WHERE gm.contact_id = ?`,
        [id]
      ),
      pool.execute(
        "SELECT * FROM contact_activities WHERE contact_id = ? ORDER BY created_at DESC",
        [id]
      )
    ]);

    contact.emails = emails;
    contact.phones = phones;
    contact.addresses = addresses;
    contact.categories = categories;
    contact.groups = groups;
    contact.activities = activities;

    res.json(contact);
  } catch (error) {
    console.error("Get contact details error:", error.message);
    res.status(500).json({ error: "Could not retrieve contact details." });
  }
});

// Create a new contact
app.post("/api/contacts", async (req, res) => {
  const {
    first_name,
    last_name,
    job_title,
    organization_name,
    priority,
    notes,
    email,
    phone,
    is_whatsapp,
    category_ids,
    group_id
  } = req.body;

  if (
    typeof first_name !== "string" ||
    !first_name.trim() ||
    typeof last_name !== "string" ||
    !last_name.trim()
  ) {
    return res.status(400).json({
      error: "First name and last name are required."
    });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const display_name = `${first_name.trim()} ${last_name.trim()}`;
    const cleanPriority = ["LOW", "MEDIUM", "HIGH", "VIP"].includes(priority)
      ? priority
      : "MEDIUM";

    const [result] = await connection.execute(
      `INSERT INTO contacts
       (first_name, last_name, display_name, job_title, organization_name, priority, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        first_name.trim(),
        last_name.trim(),
        display_name,
        job_title?.trim() || null,
        organization_name?.trim() || null,
        cleanPriority,
        notes?.trim() || null
      ]
    );

    const contactId = result.insertId;

    // Add primary email if provided
    if (email && email.trim()) {
      await connection.execute(
        `INSERT INTO contact_emails (contact_id, email, email_type, is_primary)
         VALUES (?, ?, 'WORK', 1)`,
        [contactId, email.trim()]
      );
    }

    // Add primary phone if provided
    if (phone && phone.trim()) {
      await connection.execute(
        `INSERT INTO contact_phones (contact_id, country_code, phone_number, phone_type, is_primary, is_whatsapp)
         VALUES (?, '+91', ?, 'MOBILE', 1, ?)`,
        [contactId, phone.trim(), is_whatsapp ? 1 : 0]
      );
    }

    // Add categories if provided
    if (Array.isArray(category_ids) && category_ids.length > 0) {
      for (const catId of category_ids) {
        if (Number(catId) > 0) {
          await connection.execute(
            "INSERT IGNORE INTO contact_category_map (contact_id, category_id) VALUES (?, ?)",
            [contactId, Number(catId)]
          );
        }
      }
    }

    // Add to group if provided
    if (group_id && Number(group_id) > 0) {
      await connection.execute(
        "INSERT IGNORE INTO contact_group_members (group_id, contact_id) VALUES (?, ?)",
        [Number(group_id), contactId]
      );
    }

    // Log initial creation activity
    await connection.execute(
      `INSERT INTO contact_activities (contact_id, activity_type, subject, description, activity_status)
       VALUES (?, 'STATUS_CHANGE', 'Contact Created', 'Created in Address Book', 'COMPLETED')`,
      [contactId]
    );

    await connection.commit();

    res.status(201).json({
      message: "Contact created successfully!",
      id: contactId,
      display_name
    });
  } catch (error) {
    await connection.rollback();
    console.error("Create contact error:", error.message);
    res.status(500).json({ error: "Could not create contact: " + error.message });
  } finally {
    connection.release();
  }
});

// Update contact
app.put("/api/contacts/:id", async (req, res) => {
  const { id } = req.params;
  const {
    first_name,
    last_name,
    job_title,
    organization_name,
    priority,
    notes,
    email,
    phone,
    is_whatsapp,
    category_ids
  } = req.body;

  if (!first_name?.trim() || !last_name?.trim()) {
    return res.status(400).json({
      error: "First name and last name are required."
    });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const display_name = `${first_name.trim()} ${last_name.trim()}`;
    const cleanPriority = ["LOW", "MEDIUM", "HIGH", "VIP"].includes(priority)
      ? priority
      : "MEDIUM";

    const [result] = await connection.execute(
      `UPDATE contacts
       SET first_name = ?, last_name = ?, display_name = ?, job_title = ?,
           organization_name = ?, priority = ?, notes = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [
        first_name.trim(),
        last_name.trim(),
        display_name,
        job_title?.trim() || null,
        organization_name?.trim() || null,
        cleanPriority,
        notes?.trim() || null,
        id
      ]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Contact not found." });
    }

    // Update or insert primary email
    if (email && email.trim()) {
      const [existingEmails] = await connection.execute(
        "SELECT id FROM contact_emails WHERE contact_id = ? AND is_primary = 1",
        [id]
      );
      if (existingEmails.length > 0) {
        await connection.execute(
          "UPDATE contact_emails SET email = ? WHERE id = ?",
          [email.trim(), existingEmails[0].id]
        );
      } else {
        await connection.execute(
          "INSERT INTO contact_emails (contact_id, email, email_type, is_primary) VALUES (?, ?, 'WORK', 1)",
          [id, email.trim()]
        );
      }
    }

    // Update or insert primary phone
    if (phone && phone.trim()) {
      const [existingPhones] = await connection.execute(
        "SELECT id FROM contact_phones WHERE contact_id = ? AND is_primary = 1",
        [id]
      );
      if (existingPhones.length > 0) {
        await connection.execute(
          "UPDATE contact_phones SET phone_number = ?, is_whatsapp = ? WHERE id = ?",
          [phone.trim(), is_whatsapp ? 1 : 0, existingPhones[0].id]
        );
      } else {
        await connection.execute(
          "INSERT INTO contact_phones (contact_id, country_code, phone_number, phone_type, is_primary, is_whatsapp) VALUES (?, '+91', ?, 'MOBILE', 1, ?)",
          [id, phone.trim(), is_whatsapp ? 1 : 0]
        );
      }
    }

    // Update category map if array provided
    if (Array.isArray(category_ids)) {
      await connection.execute("DELETE FROM contact_category_map WHERE contact_id = ?", [id]);
      for (const catId of category_ids) {
        if (Number(catId) > 0) {
          await connection.execute(
            "INSERT IGNORE INTO contact_category_map (contact_id, category_id) VALUES (?, ?)",
            [id, Number(catId)]
          );
        }
      }
    }

    await connection.commit();

    res.json({
      message: "Contact updated successfully!",
      id: Number(id),
      display_name
    });
  } catch (error) {
    await connection.rollback();
    console.error("Update contact error:", error.message);
    res.status(500).json({ error: "Could not update contact." });
  } finally {
    connection.release();
  }
});

// Toggle favorite status
app.patch("/api/contacts/:id/favorite", async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await pool.execute(
      `UPDATE contacts
       SET is_favorite = NOT is_favorite
       WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Contact not found." });
    }

    const [updated] = await pool.execute(
      "SELECT id, is_favorite FROM contacts WHERE id = ?",
      [id]
    );

    res.json({
      message: "Favorite updated.",
      id: Number(id),
      is_favorite: Boolean(updated[0]?.is_favorite)
    });
  } catch (error) {
    console.error("Favorite toggle error:", error.message);
    res.status(500).json({ error: "Could not update favorite status." });
  }
});

// Soft delete contact
app.delete("/api/contacts/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await pool.execute(
      `UPDATE contacts
       SET deleted_at = CURRENT_TIMESTAMP, is_active = 0
       WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Contact not found." });
    }

    res.json({ message: "Contact moved to deleted records." });
  } catch (error) {
    console.error("Delete contact error:", error.message);
    res.status(500).json({ error: "Could not delete contact." });
  }
});

// =====================================================================
// 3. CATEGORIES & GROUPS
// =====================================================================

app.get("/api/categories", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, name, slug, description, color_hex FROM categories ORDER BY name"
    );
    res.json(rows);
  } catch (error) {
    console.error("Categories error:", error.message);
    res.status(500).json({ error: "Could not retrieve categories." });
  }
});

app.post("/api/categories", async (req, res) => {
  const { name, description, color_hex } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Category name is required." });
  }

  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const color = color_hex || "#2563EB";

  try {
    const [result] = await pool.execute(
      "INSERT INTO categories (name, slug, description, color_hex) VALUES (?, ?, ?, ?)",
      [name.trim(), slug, description || null, color]
    );
    res.status(201).json({
      message: "Category created.",
      id: result.insertId,
      name: name.trim(),
      slug,
      color_hex: color
    });
  } catch (error) {
    console.error("Create category error:", error.message);
    res.status(500).json({ error: "Could not create category: " + error.message });
  }
});

app.get("/api/groups", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT g.id, g.group_name, g.slug, g.description, g.group_type, g.color_hex, g.filter_rules,
              COUNT(gm.contact_id) AS member_count
       FROM contact_groups g
       LEFT JOIN contact_group_members gm ON gm.group_id = g.id
       GROUP BY g.id
       ORDER BY g.group_name`
    );
    res.json(rows);
  } catch (error) {
    console.error("Groups error:", error.message);
    res.status(500).json({ error: "Could not retrieve groups." });
  }
});

app.post("/api/groups", async (req, res) => {
  const { group_name, description, group_type = "MANUAL", color_hex = "#16A34A", filter_rules } = req.body;
  if (!group_name || !group_name.trim()) {
    return res.status(400).json({ error: "Group name is required." });
  }

  const slug = group_name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");

  try {
    const [result] = await pool.execute(
      `INSERT INTO contact_groups (group_name, slug, description, group_type, color_hex, filter_rules)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [group_name.trim(), slug, description || null, group_type, color_hex, filter_rules ? JSON.stringify(filter_rules) : null]
    );
    res.status(201).json({
      message: "Group created.",
      id: result.insertId,
      group_name: group_name.trim(),
      slug
    });
  } catch (error) {
    console.error("Create group error:", error.message);
    res.status(500).json({ error: "Could not create group." });
  }
});

app.post("/api/contacts/:id/categories", async (req, res) => {
  const { category_id } = req.body;
  if (!category_id) return res.status(400).json({ error: "Valid category ID is required." });

  try {
    await pool.execute(
      "INSERT IGNORE INTO contact_category_map (contact_id, category_id) VALUES (?, ?)",
      [req.params.id, category_id]
    );
    res.status(201).json({ message: "Category assigned successfully." });
  } catch (error) {
    res.status(500).json({ error: "Could not assign category." });
  }
});

app.post("/api/groups/:id/contacts", async (req, res) => {
  const { contact_id } = req.body;
  if (!contact_id) return res.status(400).json({ error: "Valid contact ID is required." });

  try {
    await pool.execute(
      "INSERT IGNORE INTO contact_group_members (group_id, contact_id) VALUES (?, ?)",
      [req.params.id, contact_id]
    );
    res.status(201).json({ message: "Contact added to group successfully." });
  } catch (error) {
    res.status(500).json({ error: "Could not add contact to group." });
  }
});

// =====================================================================
// 4. ACTIVITY TIMELINE
// =====================================================================

app.get("/api/contacts/:id/activities", async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT * FROM contact_activities WHERE contact_id = ? ORDER BY created_at DESC",
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: "Could not retrieve activities." });
  }
});

app.post("/api/contacts/:id/activities", async (req, res) => {
  const { activity_type = "NOTE", subject, description, activity_status = "COMPLETED", scheduled_for } = req.body;
  if (!description && !subject) {
    return res.status(400).json({ error: "Subject or description is required." });
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO contact_activities (contact_id, activity_type, subject, description, activity_status, scheduled_for)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.params.id, activity_type, subject || activity_type, description || null, activity_status, scheduled_for || null]
    );
    res.status(201).json({ message: "Activity logged.", id: result.insertId });
  } catch (error) {
    res.status(500).json({ error: "Could not log activity." });
  }
});

// =====================================================================
// 5. DUPLICATES DETECTION & MERGE AUDIT
// =====================================================================

app.get("/api/duplicates", async (req, res) => {
  try {
    const [duplicateNames] = await pool.query(
      `SELECT LOWER(TRIM(display_name)) AS match_key, COUNT(*) AS count,
              GROUP_CONCAT(id) AS contact_ids
       FROM contacts
       WHERE deleted_at IS NULL
       GROUP BY LOWER(TRIM(display_name))
       HAVING COUNT(*) > 1`
    );

    const result = [];
    for (const d of duplicateNames) {
      const ids = d.contact_ids.split(",").map(Number);
      const [contacts] = await pool.query(
        "SELECT id, display_name, job_title, organization_name, priority FROM contacts WHERE id IN (?)",
        [ids]
      );
      result.push({
        matchType: "Name Match",
        key: d.match_key,
        contacts
      });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: "Duplicate check failed." });
  }
});

app.post("/api/contacts/merge", async (req, res) => {
  const { primary_id, secondary_id, merge_reason = "Manual duplicate resolution" } = req.body;
  if (!primary_id || !secondary_id || primary_id === secondary_id) {
    return res.status(400).json({ error: "Valid primary and secondary contact IDs are required." });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [secondary] = await connection.execute("SELECT * FROM contacts WHERE id = ?", [secondary_id]);
    if (!secondary.length) {
      await connection.rollback();
      return res.status(404).json({ error: "Secondary contact not found." });
    }

    // Save snapshot in contact_merge_audit
    await connection.execute(
      `INSERT INTO contact_merge_audit (primary_contact_id, merged_contact_id, merge_reason, backup_snapshot)
       VALUES (?, ?, ?, ?)`,
      [primary_id, secondary_id, merge_reason, JSON.stringify(secondary[0])]
    );

    // Reassign emails & phones to primary contact
    await connection.execute("UPDATE IGNORE contact_emails SET contact_id = ?, is_primary = 0 WHERE contact_id = ?", [primary_id, secondary_id]);
    await connection.execute("UPDATE IGNORE contact_phones SET contact_id = ?, is_primary = 0 WHERE contact_id = ?", [primary_id, secondary_id]);
    await connection.execute("UPDATE IGNORE contact_activities SET contact_id = ? WHERE contact_id = ?", [primary_id, secondary_id]);
    await connection.execute("UPDATE IGNORE contact_category_map SET contact_id = ? WHERE contact_id = ?", [primary_id, secondary_id]);

    // Soft delete the secondary contact
    await connection.execute(
      "UPDATE contacts SET deleted_at = CURRENT_TIMESTAMP, is_active = 0, notes = CONCAT(COALESCE(notes, ''), ' [Merged into #', ?, ']') WHERE id = ?",
      [primary_id, secondary_id]
    );

    await connection.commit();
    res.json({ message: `Contact #${secondary_id} successfully merged into #${primary_id}.` });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ error: "Merge failed: " + error.message });
  } finally {
    connection.release();
  }
});

// =====================================================================
// 6. AI AGENT ENDPOINTS
// =====================================================================

app.post("/api/agent/run", async (req, res) => {
  const requestText = typeof req.body?.request === "string" ? req.body.request.trim() : "";
  if (!requestText) {
    return res.status(400).json({ error: "Please describe what the agent should check." });
  }

  let runId;
  try {
    const { randomUUID } = require("crypto");
    runId = randomUUID();

    await pool.execute(
      `INSERT INTO agent_runs (run_id, agent_name, trigger_type, status, request_text, started_at)
       VALUES (?, 'AddressBookQualityAgent', 'manual', 'running', ?, CURRENT_TIMESTAMP)`,
      [runId, requestText]
    );

    const [contacts] = await pool.query(
      "SELECT id, display_name, job_title, organization_name, priority FROM contacts WHERE deleted_at IS NULL"
    );

    const [duplicates] = await pool.query(
      `SELECT LOWER(TRIM(display_name)) AS normalized_name, COUNT(*) AS total
       FROM contacts WHERE deleted_at IS NULL
       GROUP BY LOWER(TRIM(display_name)) HAVING COUNT(*) > 1`
    );

    const report = {
      totalContacts: contacts.length,
      possibleDuplicateNames: duplicates.map(r => ({ name: r.normalized_name, count: Number(r.total) })),
      contactsMissingJobTitle: contacts.filter(c => !c.job_title?.trim()).length,
      contactsMissingOrganization: contacts.filter(c => !c.organization_name?.trim()).length,
      vipContactsCount: contacts.filter(c => c.priority === "VIP").length
    };

    await pool.execute(
      `INSERT INTO agent_steps (run_id, step_number, agent_role, action_name, status, input_summary, output_summary, completed_at)
       VALUES (?, 1, 'DataQualityAgent', 'analyze_contacts', 'completed', ?, ?, CURRENT_TIMESTAMP)`,
      [runId, requestText, JSON.stringify(report)]
    );

    await pool.execute(
      "UPDATE agent_runs SET status = 'completed', result_summary = ?, completed_at = CURRENT_TIMESTAMP WHERE run_id = ?",
      [JSON.stringify(report), runId]
    );

    res.json({ runId, status: "completed", report });
  } catch (error) {
    console.error("Agent run error:", error.message);
    if (runId) {
      await pool.execute(
        "UPDATE agent_runs SET status = 'failed', error_message = ?, completed_at = CURRENT_TIMESTAMP WHERE run_id = ?",
        [error.message, runId]
      ).catch(() => {});
    }
    res.status(500).json({ error: "Agent run failed." });
  }
});

app.get("/api/agent/runs", async (req, res) => {
  try {
    const [runs] = await pool.query(
      "SELECT run_id, agent_name, status, request_text, result_summary, created_at FROM agent_runs ORDER BY id DESC LIMIT 20"
    );
    res.json(runs);
  } catch (error) {
    res.status(500).json({ error: "Could not retrieve agent runs." });
  }
});

// =====================================================================
// 7. START SERVER
// =====================================================================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
