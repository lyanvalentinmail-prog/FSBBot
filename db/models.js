const db = require('./init');

// ========== USERS ==========
const User = {
  create(username, email, password_hash, phone = null) {
    const stmt = db.prepare(`
      INSERT INTO users (username, email, password_hash, phone)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(username, email, password_hash, phone);
    return this.findById(result.lastInsertRowid);
  },

  findById(id) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  },

  findByEmail(email) {
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  },

  findByUsername(username) {
    return db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  },

  update(id, fields) {
    const sets = [];
    const values = [];
    for (const [key, value] of Object.entries(fields)) {
      sets.push(`${key} = ?`);
      values.push(value);
    }
    values.push(id);
    db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return this.findById(id);
  },

  count() {
    return db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  },

  getAll() {
    return db.prepare('SELECT id, username, email, phone, created_at, is_admin FROM users ORDER BY created_at DESC').all();
  }
};

// ========== BOTS ==========
const Bot = {
  create(user_id, phone, name = 'FSBBot') {
    const stmt = db.prepare(`
      INSERT INTO bots (user_id, phone, name)
      VALUES (?, ?, ?)
    `);
    const result = stmt.run(user_id, phone, name);
    return this.findById(result.lastInsertRowid);
  },

  findById(id) {
    return db.prepare('SELECT * FROM bots WHERE id = ?').get(id);
  },

  findByUserId(user_id) {
    return db.prepare('SELECT * FROM bots WHERE user_id = ? ORDER BY created_at DESC').all(user_id);
  },

  findByPhone(phone) {
    return db.prepare('SELECT * FROM bots WHERE phone = ?').get(phone);
  },

  findPublic() {
    return db.prepare(`
      SELECT b.*, u.username as owner_name
      FROM bots b
      JOIN users u ON b.user_id = u.id
      WHERE b.is_public = 1 AND b.status = 'active'
      ORDER BY b.created_at DESC
    `).all();
  },

  update(id, fields) {
    const sets = [];
    const values = [];
    for (const [key, value] of Object.entries(fields)) {
      sets.push(`${key} = ?`);
      values.push(value);
    }
    values.push(id);
    db.prepare(`UPDATE bots SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return this.findById(id);
  },

  delete(id) {
    db.prepare('DELETE FROM bots WHERE id = ?').run(id);
  },

  count() {
    return db.prepare("SELECT COUNT(*) as count FROM bots WHERE status = 'active'").get().count;
  },

  countPublic() {
    return db.prepare("SELECT COUNT(*) as count FROM bots WHERE is_public = 1 AND status = 'active'").get().count;
  },

  countPremium() {
    return db.prepare("SELECT COUNT(*) as count FROM bots WHERE is_premium = 1 AND status = 'active'").get().count;
  },

  incrementCommandsUsed(id) {
    db.prepare(`
      UPDATE bots
      SET commands_used = commands_used + 1, last_active = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(id);
  }
};

// ========== GROUPS ==========
const Group = {
  create(bot_id, name, invite_code, invite_link = null, member_count = 0, is_premium = 0, is_official = 0) {
    const stmt = db.prepare(`
      INSERT INTO groups (bot_id, name, invite_code, invite_link, member_count, is_premium, is_official)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(bot_id, name, invite_code, invite_link, member_count, is_premium, is_official);
    return this.findById(result.lastInsertRowid);
  },

  findById(id) {
    return db.prepare('SELECT * FROM groups WHERE id = ?').get(id);
  },

  findByInviteCode(code) {
    return db.prepare('SELECT * FROM groups WHERE invite_code = ?').get(code);
  },

  findAll() {
    return db.prepare(`
      SELECT g.*, b.name as bot_name, b.phone as bot_phone, u.username as owner_name
      FROM groups g
      LEFT JOIN bots b ON g.bot_id = b.id
      LEFT JOIN users u ON b.user_id = u.id
      ORDER BY g.member_count DESC, g.created_at DESC
    `).all();
  },

  findWithBots() {
    return db.prepare(`
      SELECT g.*, b.name as bot_name
      FROM groups g
      LEFT JOIN bots b ON g.bot_id = b.id
      WHERE g.bot_id IS NOT NULL
      ORDER BY g.member_count DESC
    `).all();
  },

  update(id, fields) {
    const sets = [];
    const values = [];
    for (const [key, value] of Object.entries(fields)) {
      sets.push(`${key} = ?`);
      values.push(value);
    }
    values.push(id);
    db.prepare(`UPDATE groups SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    return this.findById(id);
  },

  delete(id) {
    db.prepare('DELETE FROM groups WHERE id = ?').run(id);
  },

  count() {
    return db.prepare('SELECT COUNT(*) as count FROM groups').get().count;
  },

  countMembers() {
    const result = db.prepare('SELECT COALESCE(SUM(member_count), 0) as total FROM groups').get();
    return result.total;
  }
};

// ========== COMMANDS ==========
const Command = {
  findAll() {
    return db.prepare('SELECT * FROM commands ORDER BY category, name').all();
  },

  findByCategory(category) {
    return db.prepare('SELECT * FROM commands WHERE category = ? ORDER BY name').all(category);
  },

  findByName(name) {
    return db.prepare('SELECT * FROM commands WHERE name = ? LIMIT 1').get(name);
  },

  count() {
    return db.prepare('SELECT COUNT(DISTINCT name) as count FROM commands').get().count;
  },

  countByCategory() {
    return db.prepare(`
      SELECT category, COUNT(*) as count
      FROM commands
      GROUP BY category
      ORDER BY count DESC
    `).all();
  }
};

// ========== COMMAND LOGS ==========
const CommandLog = {
  create(bot_id, command_id, user_phone = null, group_id = null) {
    const stmt = db.prepare(`
      INSERT INTO command_logs (bot_id, command_id, user_phone, group_id)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(bot_id, command_id, user_phone, group_id);
    return result.lastInsertRowid;
  },

  countToday() {
    return db.prepare(`
      SELECT COUNT(*) as count FROM command_logs
      WHERE date(executed_at) = date('now')
    `).get().count;
  },

  countThisWeek() {
    return db.prepare(`
      SELECT COUNT(*) as count FROM command_logs
      WHERE executed_at >= datetime('now', '-7 days')
    `).get().count;
  },

  countTotal() {
    return db.prepare('SELECT COUNT(*) as count FROM command_logs').get().count;
  },

  getTopCommands(limit = 10) {
    return db.prepare(`
      SELECT c.name, c.category, COUNT(*) as usage_count
      FROM command_logs cl
      JOIN commands c ON cl.command_id = c.id
      GROUP BY cl.command_id
      ORDER BY usage_count DESC
      LIMIT ?
    `).all(limit);
  },

  getTopBots(limit = 10) {
    return db.prepare(`
      SELECT b.id, b.name, b.phone, COUNT(cl.id) as usage_count
      FROM command_logs cl
      JOIN bots b ON cl.bot_id = b.id
      GROUP BY cl.bot_id
      ORDER BY usage_count DESC
      LIMIT ?
    `).all(limit);
  }
};

// ========== SESSIONS ==========
const Session = {
  create(user_id, token_hash, expires_at) {
    const stmt = db.prepare(`
      INSERT INTO sessions (user_id, token_hash, expires_at)
      VALUES (?, ?, ?)
    `);
    const result = stmt.run(user_id, token_hash, expires_at);
    return result.lastInsertRowid;
  },

  findByTokenHash(hash) {
    return db.prepare(`
      SELECT * FROM sessions
      WHERE token_hash = ? AND expires_at > datetime('now')
    `).get(hash);
  },

  deleteByUserId(user_id) {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user_id);
  },

  cleanExpired() {
    db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
  }
};

// ========== SYSTEM STATS ==========
const SystemStats = {
  get(key) {
    const row = db.prepare('SELECT value FROM system_stats WHERE key = ?').get(key);
    return row ? row.value : null;
  },

  set(key, value) {
    db.prepare(`
      INSERT INTO system_stats (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP
    `).run(key, value, value);
  },

  getAll() {
    return db.prepare('SELECT key, value, updated_at FROM system_stats').all();
  }
};

// ========== AGGREGATE STATS ==========
const Stats = {
  getRealStats() {
    const users = User.count();
    const bots = Bot.count();
    const botsPublic = Bot.countPublic();
    const botsPremium = Bot.countPremium();
    const commands = Command.count();
    const groups = Group.count();
    const groupMembers = Group.countMembers();
    const commandsUsedToday = CommandLog.countToday();
    const commandsUsedWeek = CommandLog.countThisWeek();
    const commandsUsedTotal = CommandLog.countTotal();

    return {
      users,
      bots,
      botsPublic,
      botsPremium,
      commands,
      groups,
      groupMembers,
      commandsUsedToday,
      commandsUsedWeek,
      commandsUsedTotal
    };
  }
};

module.exports = {
  User,
  Bot,
  Group,
  Command,
  CommandLog,
  Session,
  SystemStats,
  Stats
};
