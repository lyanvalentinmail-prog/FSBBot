// FSBBot - Real Data Manager
// Loads data from API, falls back to static defaults

const DataManager = {
  // Cache
  _stats: null,
  _commands: null,
  _groups: null,
  _cacheExpiry: 0,

  // Get real stats from API
  async getStats() {
    try {
      const res = await api.getStats();
      this._stats = res;
      return res;
    } catch (err) {
      console.error('Error fetching stats:', err);
      return { users: 0, bots: 0, commands: 0, groups: 0, groupMembers: 0, commandsUsedToday: 0 };
    }
  },

  // Get real commands from API
  async getCommands(category = null) {
    try {
      const res = await api.getCommands(category);
      this._commands = res;
      return res;
    } catch (err) {
      console.error('Error fetching commands:', err);
      return { commands: [], total: 0, byCategory: [] };
    }
  },

  // Get real groups from API
  async getGroups() {
    try {
      const res = await api.getGroups();
      this._groups = res;
      return res;
    } catch (err) {
      console.error('Error fetching groups:', err);
      return { groups: [], total: 0, totalMembers: 0 };
    }
  },

  // Get command categories
  async getCategories() {
    try {
      const res = await api.getCommandCategories();
      return res;
    } catch (err) {
      console.error('Error fetching categories:', err);
      return [];
    }
  },

  // Render stats on homepage
  async renderStats() {
    const stats = await this.getStats();

    // Update counter elements
    const botCounter = document.querySelector('.subbot-counter');
    if (botCounter) {
      this._animateCounter(botCounter, stats.bots);
      botCounter.dataset.target = stats.bots;
    }

    const cmdCounter = document.querySelector('.command-counter');
    if (cmdCounter) {
      cmdCounter.textContent = stats.commands + '+';
    }

    const userCounter = document.querySelector('.user-counter');
    if (userCounter) {
      this._animateCounter(userCounter, stats.users);
    }

    const groupCounter = document.querySelector('.group-counter');
    if (groupCounter) {
      groupCounter.textContent = stats.groups;
    }

    const memberCounter = document.querySelector('.member-counter');
    if (memberCounter) {
      memberCounter.textContent = this._formatNumber(stats.groupMembers);
    }

    const todayCmds = document.querySelector('.today-commands');
    if (todayCmds) {
      todayCmds.textContent = stats.commandsUsedToday;
    }
  },

  // Render groups on homepage
  async renderGroups(limit = 8) {
    const data = await this.getGroups();
    const groupsList = document.getElementById('groups-list');
    if (!groupsList) return;

    const displayGroups = data.groups.slice(0, limit);
    if (displayGroups.length === 0) {
      groupsList.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">
          <p style="font-size: 1.1rem; margin-bottom: 8px;">Aún no hay grupos con bot</p>
          <p style="font-size: 0.9rem;">Crea tu bot y añade tu primer grupo</p>
        </div>
      `;
      return;
    }

    groupsList.innerHTML = displayGroups.map(g => `
      <div class="group-card">
        <div class="group-info">
          <div class="group-name">
            ${g.is_premium ? '<span class="group-badge-premium">✦ Premium </span>' : ''}
            ${g.is_official ? '<span class="group-badge-premium">★ Oficial </span>' : ''}
            ${this._escapeHtml(g.name)}
          </div>
          <div class="group-meta">Bot: ${this._escapeHtml(g.bot_name || 'Sin bot')} · ${g.member_count} miembros</div>
        </div>
        <a href="${g.invite_link || '#'}" class="group-join" ${g.invite_link ? 'target="_blank"' : 'onclick="return false"'}>
          ${g.invite_link ? 'Unirse' : 'Sin enlace'}
        </a>
      </div>
    `).join('');
  },

  // Render menu page from real data
  async renderMenuPage() {
    const data = await this.getCommands();
    const container = document.querySelector('.container[style*="padding-bottom"]');
    if (!container) return;

    // Update header count
    const headerEl = document.querySelector('.menu-header p:last-child code');
    if (headerEl) {
      // Update the total shown
    }

    // Clear existing static menu sections
    const existingSections = container.querySelectorAll('.menu-section');
    existingSections.forEach(s => s.remove());

    // Group commands by category
    const categories = {};
    data.commands.forEach(cmd => {
      if (!categories[cmd.category]) categories[cmd.category] = [];
      categories[cmd.category].push(cmd);
    });

    const categoryIcons = {
      juegos: '🎮', minijuegos: '🕹️', torre: '🏰', arcade: '👾',
      cartas: '🃏', dinero: '💸', perfil: '👤', ciudad: '🌃',
      banco: '🏦', robos: '🚔', casino: '🎰', gacha: '✨',
      stickers: '🎨', edicion: '✂️', descargas: '⬇️',
      grupo: '👥', interacciones: '💕', memes: '😂',
      control: '🛡️', moderacion: '⚔️', organizacion: '📋',
      subbot: '🤖'
    };

    const categoryNames = {
      juegos: 'JUEGOS EN EL CHAT',
      minijuegos: 'MINIJUEGOS RÁPIDOS',
      torre: 'LA TORRE',
      arcade: 'ARCADE 3D',
      cartas: 'CARTAS ANIME',
      dinero: 'DINERO RÁPIDO',
      perfil: 'PERFIL Y OBJETOS',
      ciudad: 'CIUDAD NEÓN',
      banco: 'BANCO Y MERCADO',
      robos: 'ROBOS Y POLICÍA',
      casino: 'CASINO',
      gacha: 'GACHA',
      stickers: 'STICKERS',
      edicion: 'EDITAR VÍDEO Y AUDIO',
      descargas: 'DESCARGAS Y HERRAMIENTAS',
      grupo: 'GRUPO Y PARTICIPANTES',
      interacciones: 'INTERACCIONES',
      memes: 'MEMES CON TU FOTO',
      control: 'CONTROL',
      moderacion: 'MODERACIÓN',
      organizacion: 'ORGANIZACIÓN',
      subbot: 'TU PROPIO BOT'
    };

    const categoryMap = {
      juegos: 'juegos', minijuegos: 'juegos', torre: 'juegos', arcade: 'juegos', cartas: 'juegos',
      dinero: 'economia', perfil: 'economia', ciudad: 'economia', banco: 'economia',
      robos: 'economia', casino: 'economia', gacha: 'economia',
      stickers: 'stickers', edicion: 'stickers',
      descargas: 'descargas',
      grupo: 'grupo', interacciones: 'grupo', memes: 'grupo',
      control: 'moderacion', moderacion: 'moderacion', organizacion: 'moderacion',
      subbot: 'bot'
    };

    // Create sections
    const totalCommands = data.total;
    Object.entries(categories).forEach(([cat, cmds]) => {
      const icon = categoryIcons[cat] || '📋';
      const title = categoryNames[cat] || cat.toUpperCase();
      const catFilter = categoryMap[cat] || 'all';

      const section = document.createElement('div');
      section.className = 'menu-section';
      section.dataset.category = catFilter;

      section.innerHTML = `
        <div class="menu-box">
          <div class="menu-box-header"><h3>${icon} ${title}</h3></div>
          <div class="menu-box-body">
            ${cmds.map(c => `
              <div class="menu-box-item">
                <span class="cmd-prefix">┃ ◇</span>
                <span class="cmd-name">.${this._escapeHtml(c.name)}</span>
                <span class="cmd-desc">${this._escapeHtml(c.description || '')}</span>
                ${c.requires_premium ? '<span class="cmd-tag premium">premium</span>' : ''}
                ${c.requires_admin ? '<span class="cmd-tag admin">admin</span>' : ''}
                ${c.requires_group && !c.requires_admin ? '<span class="cmd-tag group">grupo</span>' : ''}
              </div>
            `).join('')}
          </div>
          <div class="menu-box-footer"><span>${cmds.length} comandos</span></div>
        </div>
      `;

      container.appendChild(section);
    });

    // Update total in header
    const totalEl = document.querySelector('.menu-header');
    if (totalEl) {
      const existingCount = totalEl.querySelector('.total-count');
      if (existingCount) {
        existingCount.textContent = `${totalCommands} comandos`;
      }
    }
  },

  // Render all groups page
  async renderAllGroups() {
    const data = await this.getGroups();
    const list = document.getElementById('all-groups-list');
    if (!list) return;

    if (data.groups.length === 0) {
      list.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: var(--text-muted);">
          <p style="font-size: 1.2rem; margin-bottom: 12px;">No hay grupos todavía</p>
          <p>Sé el primero en crear un grupo con bot.</p>
          <a href="/registro.html" class="btn btn-primary" style="margin-top: 24px; display: inline-flex;">Crear mi bot</a>
        </div>
      `;
      return;
    }

    list.innerHTML = data.groups.map(g => `
      <div class="group-card">
        <div class="group-info">
          <div class="group-name">
            ${g.is_premium ? '<span class="group-badge-premium">✦ Premium </span>' : ''}
            ${g.is_official ? '<span class="group-badge-premium">★ Oficial </span>' : ''}
            ${this._escapeHtml(g.name)}
          </div>
          <div class="group-meta">Bot: ${this._escapeHtml(g.bot_name || 'Sin bot')} · ${g.member_count} miembros</div>
        </div>
        <a href="${g.invite_link || '#'}" class="group-join" ${g.invite_link ? 'target="_blank"' : 'onclick="return false"'}>
          ${g.invite_link ? 'Unirse' : 'Sin enlace'}
        </a>
      </div>
    `).join('');
  },

  // Helpers
  _animateCounter(el, target) {
    let current = 0;
    const step = Math.max(1, Math.ceil(target / 60));
    const interval = setInterval(() => {
      current += step;
      if (current >= target) { current = target; clearInterval(interval); }
      el.textContent = current;
    }, 30);
  },

  _formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  },

  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};

window.DataManager = DataManager;
