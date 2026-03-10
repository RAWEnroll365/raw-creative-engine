/* ══════════════════════════════════════════════════════════════════
   LocalStorage manager for RAW Creative Engine
   ══════════════════════════════════════════════════════════════════ */

window.AppStorage = {
  KEY: 'raw_creative_engine_projects',
  MAX_PROJECTS: 10,

  getProjects() {
    try {
      return JSON.parse(localStorage.getItem(this.KEY)) || [];
    } catch {
      return [];
    }
  },

  saveProject(name, data) {
    const projects = this.getProjects();
    const entry = {
      id: Date.now().toString(36),
      name,
      date: new Date().toISOString(),
      data,
    };

    // Remove existing with same name
    const filtered = projects.filter((p) => p.name !== name);
    filtered.unshift(entry);

    // Keep max
    while (filtered.length > this.MAX_PROJECTS) filtered.pop();

    localStorage.setItem(this.KEY, JSON.stringify(filtered));
    return entry;
  },

  loadProject(id) {
    const projects = this.getProjects();
    return projects.find((p) => p.id === id);
  },

  deleteProject(id) {
    const projects = this.getProjects().filter((p) => p.id !== id);
    localStorage.setItem(this.KEY, JSON.stringify(projects));
  },

  // Quick access to last settings (auto-save)
  SETTINGS_KEY: 'raw_creative_engine_settings',

  getSettings() {
    try {
      return JSON.parse(localStorage.getItem(this.SETTINGS_KEY)) || {};
    } catch {
      return {};
    }
  },

  saveSettings(settings) {
    localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(settings));
  },
};
