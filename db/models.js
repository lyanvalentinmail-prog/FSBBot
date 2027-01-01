// Data models using in-memory store (Vercel/serverless compatible)
const data = require('./memory');

// Helper: find item in Map by predicate
function findInMap(map, predicate) {
  for (const item of map.values()) {
    if (predicate(item)) return item;
  }
  return null;
}

function filterMap(map, predicate) {
  const results = [];
  for (const item of map.values()) {
    if (predicate(item)) results.push(item);
  }
  return results;
}

// ========== USERS ==========
const User = {
  create(username, email, password_hash, phone = null) {
    const id = data.nextId.users++;
    const user = {
      id,
      username,
      email,
      password_hash,
      phone,
      created_at: new Date().toISOString(),
      is_admin: 0
    };
    data.users.set(id, user);
    return { ...user };
  },

  findById(id) {
    const user = data.users.get(id);
    return user ? { ...user } : null;
  },

  findByEmail(email) {
    const user = findInMap(data.users, u => u.email === email);
    return user ? { ...user } : null;
  },

  findByUsername(username) {
    const user = findInMap(data.users, u => u.username === username);
    return user ? { ...user } : null;
  },

  update(id, fields) {
    const user = data.users.get(id);
    if (!user) return null;
    Object.assign(user, fields);
    return { ...user };
  },

  count() {
    return data.users.size;
  },

  getAll() {
    return filterMap(data.users, () => true).map(u => ({
      id: u.id,
      username: u.username,
      email: u.email,
      phone: u.phone,
      created_at: u.created_at,
      is_admin: u.is_admin
    }));
  }
};

// ========== BOTS ==========
const Bot = {
  create(user_id, phone, name = 'FSBBot') {
    const id = data.nextId.bots++;
    const bot = {
      id,
      user_id,
      phone,
      name,
      currency: 'coins',
      prefix: '.',
      greeting: '¡Hola! Soy {name}, tu bot de WhatsApp.',
      status: 'active',
      is_public: 0,
      is_premium: 0,
      premium_expires: null,
      cover_image: null,
      commands_used: 0,
      created_at: new Date().toISOString(),
      last_active: new Date().toISOString()
    };
    data.bots.set(id, bot);
    return { ...bot };
  },

  findById(id) {
    const bot = data.bots.get(id);
    return bot ? { ...bot } : null;
  },

  findByUserId(user_id) {
    return filterMap(data.bots, b => b.user_id === user_id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(b => ({ ...b }));
  },

  findByPhone(phone) {
    const bot = findInMap(data.bots, b => b.phone === phone);
    return bot ? { ...bot } : null;
  },

  findPublic() {
    const publicBots = filterMap(data.bots, b => b.is_public === 1 && b.status === 'active');
    return publicBots.map(b => {
      const owner = data.users.get(b.user_id);
      return { ...b, owner_name: owner ? owner.username : null };
    });
  },

  update(id, fields) {
    const bot = data.bots.get(id);
    if (!bot) return null;
    Object.assign(bot, fields);
    return { ...bot };
  },

  delete(id) {
    data.bots.delete(id);
  },

  count() {
    return filterMap(data.bots, b => b.status === 'active').length;
  },

  countPublic() {
    return filterMap(data.bots, b => b.is_public === 1 && b.status === 'active').length;
  },

  countPremium() {
    return filterMap(data.bots, b => b.is_premium === 1 && b.status === 'active').length;
  },

  incrementCommandsUsed(id) {
    const bot = data.bots.get(id);
    if (bot) {
      bot.commands_used++;
      bot.last_active = new Date().toISOString();
    }
  }
};

// ========== GROUPS ==========
const Group = {
  create(bot_id, name, invite_code, invite_link = null, member_count = 0, is_premium = 0, is_official = 0) {
    const id = data.nextId.groups++;
    const group = {
      id,
      bot_id,
      name,
      invite_code,
      invite_link,
      member_count,
      is_premium,
      is_official,
      created_at: new Date().toISOString()
    };
    data.groups.set(id, group);
    return { ...group };
  },

  findById(id) {
    const group = data.groups.get(id);
    return group ? { ...group } : null;
  },

  findByInviteCode(code) {
    const group = findInMap(data.groups, g => g.invite_code === code);
    return group ? { ...group } : null;
  },

  findAll() {
    const groups = filterMap(data.groups, () => true)
      .sort((a, b) => b.member_count - a.member_count || new Date(b.created_at) - new Date(a.created_at));

    return groups.map(g => {
      const bot = g.bot_id ? data.bots.get(g.bot_id) : null;
      const owner = bot ? data.users.get(bot.user_id) : null;
      return {
        ...g,
        bot_name: bot ? bot.name : null,
        bot_phone: bot ? bot.phone : null,
        owner_name: owner ? owner.username : null
      };
    });
  },

  findWithBots() {
    return filterMap(data.groups, g => g.bot_id !== null).map(g => {
      const bot = data.bots.get(g.bot_id);
      return { ...g, bot_name: bot ? bot.name : null };
    });
  },

  update(id, fields) {
    const group = data.groups.get(id);
    if (!group) return null;
    Object.assign(group, fields);
    return { ...group };
  },

  delete(id) {
    data.groups.delete(id);
  },

  count() {
    return data.groups.size;
  },

  countMembers() {
    let total = 0;
    for (const g of data.groups.values()) {
      total += g.member_count;
    }
    return total;
  }
};

// ========== COMMANDS ==========
const Command = {
  findAll() {
    return filterMap(data.commands, () => true)
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  },

  findByCategory(category) {
    return filterMap(data.commands, c => c.category === category)
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  findByName(name) {
    const cmd = findInMap(data.commands, c => c.name === name);
    return cmd ? { ...cmd } : null;
  },

  count() {
    const uniqueNames = new Set();
    for (const cmd of data.commands.values()) {
      uniqueNames.add(cmd.name);
    }
    return uniqueNames.size;
  },

  countByCategory() {
    const counts = {};
    for (const cmd of data.commands.values()) {
      counts[cmd.category] = (counts[cmd.category] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }
};

// ========== COMMAND LOGS ==========
const CommandLog = {
  create(bot_id, command_id, user_phone = null, group_id = null) {
    const id = data.nextId.command_logs++;
    const log = {
      id,
      bot_id,
      command_id,
      user_phone,
      group_id,
      executed_at: new Date().toISOString()
    };
    data.command_logs.set(id, log);
    return id;
  },

  countToday() {
    const today = new Date().toISOString().split('T')[0];
    return filterMap(data.command_logs, l => l.executed_at.startsWith(today)).length;
  },

  countThisWeek() {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    return filterMap(data.command_logs, l => l.executed_at >= weekAgo).length;
  },

  countTotal() {
    return data.command_logs.size;
  },

  getTopCommands(limit = 10) {
    const counts = {};
    for (const log of data.command_logs.values()) {
      counts[log.command_id] = (counts[log.command_id] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([cmdId, usage_count]) => {
        const cmd = data.commands.get(parseInt(cmdId));
        return { name: cmd ? cmd.name : 'unknown', category: cmd ? cmd.category : 'unknown', usage_count };
      })
      .sort((a, b) => b.usage_count - a.usage_count)
      .slice(0, limit);
  },

  getTopBots(limit = 10) {
    const counts = {};
    for (const log of data.command_logs.values()) {
      counts[log.bot_id] = (counts[log.bot_id] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([botId, usage_count]) => {
        const bot = data.bots.get(parseInt(botId));
        return { id: parseInt(botId), name: bot ? bot.name : 'unknown', phone: bot ? bot.phone : '', usage_count };
      })
      .sort((a, b) => b.usage_count - a.usage_count)
      .slice(0, limit);
  }
};

// ========== SESSIONS ==========
const Session = {
  create(user_id, token_hash, expires_at) {
    const id = data.nextId.sessions++;
    const session = { id, user_id, token_hash, expires_at, created_at: new Date().toISOString() };
    data.sessions.set(id, session);
    return id;
  },

  findByTokenHash(hash) {
    const session = findInMap(data.sessions, s => s.token_hash === hash && s.expires_at > new Date().toISOString());
    return session ? { ...session } : null;
  },

  deleteByUserId(user_id) {
    for (const [id, session] of data.sessions.entries()) {
      if (session.user_id === user_id) {
        data.sessions.delete(id);
      }
    }
  },

  cleanExpired() {
    const now = new Date().toISOString();
    for (const [id, session] of data.sessions.entries()) {
      if (session.expires_at <= now) {
        data.sessions.delete(id);
      }
    }
  }
};

// ========== SYSTEM STATS ==========
const SystemStats = {
  get(key) {
    const row = data.system_stats.get(key);
    return row ? row.value : null;
  },

  set(key, value) {
    data.system_stats.set(key, { value, updated_at: new Date().toISOString() });
  },

  getAll() {
    return filterMap(data.system_stats, () => true);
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
