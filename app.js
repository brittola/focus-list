// FocusList - Aplicação de Gerenciamento de Atividades
// Arquitetura modular com separação de responsabilidades

// ===== SERVIÇOS =====

// Serviço de armazenamento local
class StorageService {
  static get(key) {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error("Erro ao ler do localStorage:", error);
      return null;
    }
  }

  static set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error("Erro ao salvar no localStorage:", error);
      return false;
    }
  }

  static remove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (error) {
      console.error("Erro ao remover do localStorage:", error);
      return false;
    }
  }

  static clear() {
    try {
      localStorage.clear();
      return true;
    } catch (error) {
      console.error("Erro ao limpar localStorage:", error);
      return false;
    }
  }
}

// Serviço de atividades
class ActivityService {
  static STORAGE_KEY = "focuslist_activities";
  static STORAGE_CATEGORIES = "focuslist_categories";

  // Obter todas as atividades
  static getAll() {
    return StorageService.get(this.STORAGE_KEY) || [];
  }

  // Salvar todas as atividades
  static saveAll(activities) {
    return StorageService.set(this.STORAGE_KEY, activities);
  }

  // Criar nova atividade
  static create(activityData) {
    const activities = this.getAll();
    const newActivity = {
      id: this.generateId(),
      title: activityData.title,
      description: activityData.description || "",
      category: activityData.category || "Geral",
      priority: activityData.priority || "Nenhuma",
      status: "inactive", // inactive, active, paused, completed
      timeSpent: 0, // em segundos
      createdAt: new Date().toISOString(),
      completedAt: null,
      subtasks: [],
    };

    activities.push(newActivity);
    this.saveAll(activities);
    return newActivity;
  }

  // Atualizar atividade
  static update(id, updates) {
    const activities = this.getAll();
    const index = activities.findIndex((activity) => activity.id === id);

    if (index !== -1) {
      activities[index] = { ...activities[index], ...updates };
      this.saveAll(activities);
      return activities[index];
    }
    return null;
  }

  // Deletar atividade
  static delete(id) {
    const activities = this.getAll();
    const filtered = activities.filter((activity) => activity.id !== id);
    this.saveAll(filtered);
    return true;
  }

  // Obter atividade por ID
  static getById(id) {
    const activities = this.getAll();
    return activities.find((activity) => activity.id === id);
  }

  // Gerar ID único
  static generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Obter categorias
  static getCategories() {
    return (
      StorageService.get(this.STORAGE_CATEGORIES) || [
        "Estudo",
        "Trabalho",
        "Pessoal",
        "Geral",
      ]
    );
  }

  // Adicionar categoria
  static addCategory(category) {
    const categories = this.getCategories();
    if (!categories.includes(category)) {
      categories.push(category);
      StorageService.set(this.STORAGE_CATEGORIES, categories);
    }
    return categories;
  }

  // Formatar tempo em segundos para HH:MM:SS
  static formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours.toString().padStart(2, "0")}:${minutes
        .toString()
        .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${minutes.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  }
}

// Serviço de timer
class TimerService {
  static STORAGE_KEY = "focuslist_timer_settings";
  static STORAGE_CURRENT_TIMER = "focuslist_current_timer";

  constructor() {
    this.timer = null;
    this.currentActivityId = null;
    this.isRunning = false;
    this.isBreak = false;
    this.timeLeft = 0;
    this.startTime = null;
    this.pausedTime = 0;

    this.loadSettings();
    this.loadCurrentTimer();
  }

  // Carregar configurações do timer
  loadSettings() {
    const settings = StorageService.get(TimerService.STORAGE_KEY) || {
      workTime: 25, // minutos
      breakTime: 5, // minutos
      autoPauseOnBreak: true,
      soundEnabled: true,
    };

    this.workTime = settings.workTime * 60; // converter para segundos
    this.breakTime = settings.breakTime * 60;
    this.autoPauseOnBreak = settings.autoPauseOnBreak;
    this.soundEnabled = settings.soundEnabled;
  }

  // Salvar configurações
  saveSettings() {
    const settings = {
      workTime: this.workTime / 60,
      breakTime: this.breakTime / 60,
      autoPauseOnBreak: this.autoPauseOnBreak,
      soundEnabled: this.soundEnabled,
    };
    StorageService.set(TimerService.STORAGE_KEY, settings);
  }

  // Carregar timer atual
  loadCurrentTimer() {
    const currentTimer = StorageService.get(TimerService.STORAGE_CURRENT_TIMER);
    if (currentTimer) {
      this.currentActivityId = currentTimer.activityId;
      this.timeLeft = currentTimer.timeLeft;
      this.isBreak = currentTimer.isBreak;
      this.startTime = currentTimer.startTime;
      this.pausedTime = currentTimer.pausedTime;
    }
  }

  // Salvar estado atual do timer
  saveCurrentTimer() {
    const currentTimer = {
      activityId: this.currentActivityId,
      timeLeft: this.timeLeft,
      isBreak: this.isBreak,
      startTime: this.startTime,
      pausedTime: this.pausedTime,
    };
    StorageService.set(TimerService.STORAGE_CURRENT_TIMER, currentTimer);
  }

  // Iniciar timer para uma atividade
  startTimer(activityId) {
    this.stopTimer();

    this.currentActivityId = activityId;
    this.isBreak = false;
    this.timeLeft = this.workTime;
    this.startTime = Date.now();
    this.pausedTime = 0;

    this.isRunning = true;
    this.timer = setInterval(() => this.tick(), 1000);
    this.saveCurrentTimer();

    // Atualizar status da atividade
    ActivityService.update(activityId, { status: "active" });

    return true;
  }

  // Pausar timer
  pauseTimer() {
    if (this.isRunning) {
      this.isRunning = false;
      clearInterval(this.timer);
      this.pausedTime += Date.now() - this.startTime;

      // Atualizar status da atividade
      if (this.currentActivityId) {
        ActivityService.update(this.currentActivityId, { status: "paused" });
      }

      this.saveCurrentTimer();
    }
  }

  // Retomar timer
  resumeTimer() {
    if (!this.isRunning && this.timeLeft > 0) {
      this.isRunning = true;
      this.startTime = Date.now();
      this.timer = setInterval(() => this.tick(), 1000);

      // Atualizar status da atividade
      if (this.currentActivityId && !this.isBreak) {
        ActivityService.update(this.currentActivityId, { status: "active" });
      }

      this.saveCurrentTimer();
    }
  }

  // Parar timer completamente
  stopTimer() {
    this.isRunning = false;
    clearInterval(this.timer);
    this.timer = null;
    this.currentActivityId = null;
    this.timeLeft = 0;
    this.startTime = null;
    this.pausedTime = 0;
    this.isBreak = false;

    StorageService.remove(TimerService.STORAGE_CURRENT_TIMER);
  }

  // Tick do timer
  tick() {
    if (this.timeLeft <= 0) {
      this.onTimerComplete();
      return;
    }

    this.timeLeft--;
    this.saveCurrentTimer();

    // Atualizar tempo gasto na atividade
    if (this.currentActivityId && !this.isBreak) {
      const activity = ActivityService.getById(this.currentActivityId);
      if (activity) {
        const timeSpent = Math.floor(
          (Date.now() - this.startTime + this.pausedTime) / 1000
        );
        ActivityService.update(this.currentActivityId, { timeSpent });
      }
    }
  }

  // Quando o timer completa
  onTimerComplete() {
    this.isRunning = false;
    clearInterval(this.timer);

    if (this.soundEnabled) {
      this.playNotificationSound();
    }

    if (!this.isBreak) {
      // Timer de trabalho completado
      this.isBreak = true;
      this.timeLeft = this.breakTime;

      // Pausar atividade automaticamente se configurado
      if (this.autoPauseOnBreak && this.currentActivityId) {
        ActivityService.update(this.currentActivityId, { status: "paused" });
      }

      // Iniciar timer de descanso
      this.startTime = Date.now();
      this.pausedTime = 0;
      this.isRunning = true;
      this.timer = setInterval(() => this.tick(), 1000);

      this.showNotification("Tempo de foco concluído! Iniciando descanso...");
    } else {
      // Timer de descanso completado
      this.stopTimer();
      this.showNotification(
        "Descanso concluído! Pronto para retomar o trabalho."
      );
    }

    this.saveCurrentTimer();
  }

  // Formatar tempo restante
  formatTimeLeft() {
    const minutes = Math.floor(this.timeLeft / 60);
    const seconds = this.timeLeft % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  }

  // Tocar som de notificação
  playNotificationSound() {
    try {
      const audio = new Audio(
        "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU7k9n1unEiBC13yO/eizEIHWq+8+OWT"
      );
      audio.play();
    } catch (error) {
      console.log("Não foi possível reproduzir o som");
    }
  }

  // Mostrar notificação
  showNotification(message) {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("FocusList", { body: message });
    } else {
      alert(message);
    }
  }

  // Concluir atividade atual
  completeActivity() {
    if (this.currentActivityId) {
      const activity = ActivityService.getById(this.currentActivityId);
      if (activity) {
        const totalTimeSpent = Math.floor(
          (Date.now() - this.startTime + this.pausedTime) / 1000
        );
        ActivityService.update(this.currentActivityId, {
          status: "completed",
          timeSpent: totalTimeSpent,
          completedAt: new Date().toISOString(),
        });
      }
    }
    this.stopTimer();
  }
}

// Serviço de estatísticas
class StatsService {
  static calculateStats() {
    const activities = ActivityService.getAll();
    const completed = activities.filter((a) => a.status === "completed");

    const stats = {
      totalActivities: completed.length,
      totalTimeSpent: completed.reduce((sum, a) => sum + a.timeSpent, 0),
      byCategory: {},
      byPriority: {},
      weekly: this.getWeeklyStats(completed),
      averageSessionTime: 0,
    };

    // Estatísticas por categoria
    completed.forEach((activity) => {
      const category = activity.category;
      if (!stats.byCategory[category]) {
        stats.byCategory[category] = { count: 0, timeSpent: 0 };
      }
      stats.byCategory[category].count++;
      stats.byCategory[category].timeSpent += activity.timeSpent;
    });

    // Estatísticas por prioridade
    completed.forEach((activity) => {
      const priority = activity.priority;
      if (!stats.byPriority[priority]) {
        stats.byPriority[priority] = { count: 0, timeSpent: 0 };
      }
      stats.byPriority[priority].count++;
      stats.byPriority[priority].timeSpent += activity.timeSpent;
    });

    // Tempo médio por sessão
    if (completed.length > 0) {
      stats.averageSessionTime = Math.floor(
        stats.totalTimeSpent / completed.length
      );
    }

    return stats;
  }

  static getWeeklyStats(activities) {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const weeklyActivities = activities.filter(
      (a) => new Date(a.completedAt) >= weekAgo
    );

    return {
      count: weeklyActivities.length,
      timeSpent: weeklyActivities.reduce((sum, a) => sum + a.timeSpent, 0),
    };
  }

  static formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }
  
  static formatTimeDetailed(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }
}

// ===== GERENCIADOR DE ESTADO =====

class AppState {
  constructor() {
    this.currentSection = "home";
    this.activities = [];
    this.timer = new TimerService();
    this.stats = {};

    this.loadData();
    this.setupEventListeners();
    this.updateUI();
  }

  // Carregar dados iniciais
  loadData() {
    this.activities = ActivityService.getAll();
    this.stats = StatsService.calculateStats();
  }

  // Configurar event listeners
  setupEventListeners() {
    // Navegação
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const section = link.getAttribute("href").substring(1);
        this.navigateTo(section);
      });
    });

    // Modal de nova atividade
    const modalToggle = document.getElementById("modal-toggle");
    const modalForm = document.querySelector(".modal form");

    if (modalForm) {
      modalForm.addEventListener("submit", (e) => {
        e.preventDefault();
        console.log("Formulário submetido!");
        this.createActivity();
      });
    } else {
      console.error("Formulário do modal não encontrado!");
    }

    // Configurações
    this.setupSettingsListeners();

    // Exportação/Importação
    this.setupExportImportListeners();

    // Timer
    this.setupTimerListeners();
  }

  // Navegar para seção
  navigateTo(section) {
    // Esconder todas as seções
    document.querySelectorAll("section").forEach((s) => {
      s.style.display = "none";
    });

    // Mostrar seção atual
    const currentSection = document.getElementById(section);
    if (currentSection) {
      currentSection.style.display = "block";
    }

    // Atualizar navegação
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.classList.remove("active");
    });
    document.getElementById(`link-${section}`).classList.add("active");

    this.currentSection = section;

    // Atualizar UI específica da seção
    if (section === "stats") {
      this.updateStatsUI();
    } else if (section === "timer") {
      this.updateTimerUI();
    }
  }

  // Criar nova atividade
  createActivity() {
    const title = document.getElementById("title").value.trim();
    const description = document.getElementById("desc").value.trim();
    const category = document.getElementById("cat").value;
    const priority = document.getElementById("priority").value;

    if (!title) {
      alert("Por favor, insira um título para a atividade.");
      return;
    }

    const newActivity = ActivityService.create({
      title,
      description,
      category,
      priority,
    });

    // Adicionar categoria se não existir
    ActivityService.addCategory(category);

    // Limpar formulário e fechar modal
    document.getElementById("modal-toggle").checked = false;
    document.querySelector(".modal form").reset();

    // Atualizar UI
    this.loadData();
    this.updateActivitiesUI();

    console.log("Atividade criada:", newActivity);
    alert("Atividade criada com sucesso!");
  }

  // Atualizar UI das atividades
  updateActivitiesUI() {
    const taskList = document.querySelector(".task-list");
    if (!taskList) return;

    // Limpar lista atual
    taskList.innerHTML = "";

    // Agrupar atividades por status
    const activeActivities = this.activities.filter(
      (a) => a.status === "active"
    );
    const pausedActivities = this.activities.filter(
      (a) => a.status === "paused"
    );
    const inactiveActivities = this.activities.filter(
      (a) => a.status === "inactive"
    );
    const completedActivities = this.activities.filter(
      (a) => a.status === "completed"
    );

    // Mostrar atividades ativas primeiro
    [...activeActivities, ...pausedActivities, ...inactiveActivities].forEach(
      (activity) => {
        taskList.appendChild(this.createActivityCard(activity));
      }
    );

    // Mostrar atividades concluídas por último
    completedActivities.forEach((activity) => {
      taskList.appendChild(this.createActivityCard(activity));
    });

    // Atualizar contador
    const counter = document.querySelector("#home .card .subtle");
    if (counter) {
      counter.textContent = `${this.activities.length} atividades`;
    }
  }

  // Criar card de atividade
  createActivityCard(activity) {
    const card = document.createElement("article");
    card.className = "task-card";
    card.setAttribute("data-id", activity.id);

    const statusDot = this.getStatusDot(activity.status);
    const timeDisplay = ActivityService.formatTime(activity.timeSpent);
    const actions = this.getActivityActions(activity);

    card.innerHTML = `
      <div class="task-left">
        <div class="status-dot" style="background:${statusDot.color}"></div>
        <div class="task-info">
          <div class="task-title">${activity.title}</div>
          <div class="task-meta">Categoria: ${activity.category} • Prioridade: ${activity.priority}</div>
        </div>
      </div>
      <div class="task-actions">
        ${actions}
      </div>
    `;

    // Adicionar event listeners aos botões
    this.addActivityEventListeners(card, activity);

    return card;
  }

  // Obter informações expandidas da atividade
  getExpandedInfo(activity) {
    const createdAt = new Date(activity.createdAt).toLocaleString('pt-BR');
    const completedAt = activity.completedAt ? new Date(activity.completedAt).toLocaleString('pt-BR') : 'Não concluída';
    
    return `
      <div class="task-details" style="margin-top:8px; padding:8px; background:rgba(0,0,0,0.02); border-radius:6px; font-size:12px;">
        <div><strong>Descrição:</strong> ${activity.description || 'Sem descrição'}</div>
        <div><strong>Criada em:</strong> ${createdAt}</div>
        <div><strong>Concluída em:</strong> ${completedAt}</div>
        <div><strong>Tempo total:</strong> ${ActivityService.formatTime(activity.timeSpent)}</div>
      </div>
    `;
  }

  // Obter cor do status
  getStatusDot(status) {
    const colors = {
      active: "linear-gradient(45deg,#60a5fa,#2563eb)",
      paused: "#f59e0b",
      completed: "linear-gradient(45deg,#34d399,#10b981)",
      inactive: "#9ca3af",
    };
    return { color: colors[status] || colors.inactive };
  }

  // Obter ações da atividade
  getActivityActions(activity) {
    switch (activity.status) {
      case "active":
        return `
          <button class="btn warn" data-action="pause">⏸️ Pausar</button>
          <button class="btn positive" data-action="complete">✅ Concluir</button>
        `;
      case "paused":
        return `
          <button class="btn" data-action="resume">▶️ Retomar</button>
          <button class="btn positive" data-action="complete">✅ Concluir</button>
        `;
      case "completed":
        return `
          <button class="btn ghost" data-action="view">👁️ Ver</button>
        `;
      default:
        return `
          <button class="btn" data-action="start">▶️ Iniciar</button>
          <button class="btn ghost" data-action="delete">🗑️ Excluir</button>
        `;
    }
  }

  // Adicionar event listeners aos botões da atividade
  addActivityEventListeners(card, activity) {
    const buttons = card.querySelectorAll("[data-action]");
    buttons.forEach((button) => {
      button.addEventListener("click", (e) => {
        const action = e.target.getAttribute("data-action");
        this.handleActivityAction(activity.id, action);
      });
    });
  }

  // Manipular ação da atividade
  handleActivityAction(activityId, action) {
    const activity = ActivityService.getById(activityId);
    if (!activity) return;

    switch (action) {
      case "start":
        this.startActivity(activityId);
        break;
      case "pause":
        this.pauseActivity(activityId);
        break;
      case "resume":
        this.resumeActivity(activityId);
        break;
      case "complete":
        this.completeActivity(activityId);
        break;
      case "delete":
        if (confirm("Tem certeza que deseja excluir esta atividade?")) {
          this.deleteActivity(activityId);
        }
        break;
      case "view":
        this.viewActivity(activityId);
        break;
    }
  }

  // Iniciar atividade
  startActivity(activityId) {
    // Parar timer atual se houver
    this.timer.stopTimer();

    // Iniciar novo timer
    this.timer.startTimer(activityId);

    // Atualizar UI
    this.loadData();
    this.updateActivitiesUI();
    this.updateTimerUI();
  }

  // Pausar atividade
  pauseActivity(activityId) {
    this.timer.pauseTimer();
    this.loadData();
    this.updateActivitiesUI();
  }

  // Retomar atividade
  resumeActivity(activityId) {
    this.timer.resumeTimer();
    this.loadData();
    this.updateActivitiesUI();
  }

  // Concluir atividade
  completeActivity(activityId) {
    this.timer.completeActivity();
    this.loadData();
    this.updateActivitiesUI();
    this.updateStatsUI();
  }

  // Deletar atividade
  deleteActivity(activityId) {
    ActivityService.delete(activityId);
    this.loadData();
    this.updateActivitiesUI();
  }

  // Ver atividade (expandir/contrair detalhes)
  viewActivity(activityId) {
    console.log('viewActivity chamada para:', activityId);
    const activityCard = document.querySelector(`[data-id="${activityId}"]`);
    console.log('Card encontrado:', activityCard);
    if (activityCard) {
      const isExpanded = activityCard.hasAttribute('data-expanded');
      
      if (isExpanded) {
        // Contrair - remover detalhes
        activityCard.removeAttribute('data-expanded');
        const detailsDiv = activityCard.querySelector('.task-details');
        if (detailsDiv) {
          detailsDiv.remove();
        }
        
        // Atualizar botão
        const viewBtn = activityCard.querySelector('[data-action="view"]');
        if (viewBtn) {
          viewBtn.textContent = '👁️ Ver';
        }
      } else {
        // Expandir - adicionar detalhes
        activityCard.setAttribute('data-expanded', 'true');
        const taskInfo = activityCard.querySelector('.task-info');
        if (taskInfo) {
          const activity = ActivityService.getById(activityId);
          const detailsHTML = this.getExpandedInfo(activity);
          taskInfo.insertAdjacentHTML('beforeend', detailsHTML);
        }
        
        // Atualizar botão
        const viewBtn = activityCard.querySelector('[data-action="view"]');
        if (viewBtn) {
          viewBtn.textContent = '👁️ Ocultar';
        }
      }
    }
  }

  // Configurar listeners de exportação/importação
  setupExportImportListeners() {
    const exportBtn = document.getElementById('export-activities');
    const importBtn = document.getElementById('import-activities');
    const clearBtn = document.getElementById('clear-history');
    const fileInput = document.getElementById('file-input');

    // Exportar atividades
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        this.exportActivities();
      });
    }

    // Importar atividades
    if (importBtn) {
      importBtn.addEventListener('click', () => {
        fileInput.click();
      });
    }

    // Input de arquivo
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        this.importActivities(e.target.files[0]);
      });
    }

    // Limpar histórico
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.clearHistory();
      });
    }
  }

  // Exportar atividades para JSON
  exportActivities() {
    try {
      const activities = ActivityService.getAll();
      const categories = ActivityService.getCategories();
      
      const exportData = {
        activities: activities,
        categories: categories,
        exportDate: new Date().toISOString(),
        version: '1.0',
        appName: 'FocusList'
      };

      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `focuslist-activities-${new Date().toISOString().split('T')[0]}.json`;
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      URL.revokeObjectURL(url);
      
      console.log('Atividades exportadas com sucesso!');
      alert('Atividades exportadas com sucesso!');
    } catch (error) {
      console.error('Erro ao exportar atividades:', error);
      alert('Erro ao exportar atividades. Tente novamente.');
    }
  }

  // Importar atividades de JSON
  importActivities(file) {
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      alert('Por favor, selecione um arquivo JSON válido.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        
        // Validar estrutura do arquivo
        if (!this.validateImportData(data)) {
          alert('Arquivo inválido. Certifique-se de que é um arquivo de exportação do FocusList.');
          return;
        }

        // Confirmar importação
        const confirmMessage = `Deseja importar ${data.activities.length} atividades?\n\n` +
          `⚠️ ATENÇÃO: Isso irá substituir todas as atividades atuais.`;
        
        if (confirm(confirmMessage)) {
          this.performImport(data);
        }
      } catch (error) {
        console.error('Erro ao importar arquivo:', error);
        alert('Erro ao ler o arquivo. Certifique-se de que é um JSON válido.');
      }
    };

    reader.readAsText(file);
  }

  // Validar dados de importação
  validateImportData(data) {
    return data && 
           data.activities && 
           Array.isArray(data.activities) &&
           data.categories &&
           Array.isArray(data.categories) &&
           data.appName === 'FocusList';
  }

  // Realizar importação
  performImport(data) {
    try {
      // Backup das atividades atuais
      const currentActivities = ActivityService.getAll();
      const currentCategories = ActivityService.getCategories();
      
      // Salvar backup
      const backupData = {
        activities: currentActivities,
        categories: currentCategories,
        backupDate: new Date().toISOString()
      };
      
      StorageService.set('focuslist_backup', backupData);
      
      // Importar novas atividades
      ActivityService.saveAll(data.activities);
      StorageService.set(ActivityService.STORAGE_CATEGORIES, data.categories);
      
      // Recarregar dados e atualizar UI
      this.loadData();
      this.updateActivitiesUI();
      this.updateStatsUI();
      
      console.log('Atividades importadas com sucesso!');
      alert(`Importação concluída!\n\n` +
            `✅ ${data.activities.length} atividades importadas\n\n` +
            `Um backup das atividades anteriores foi salvo.`);
      
    } catch (error) {
      console.error('Erro ao importar atividades:', error);
      alert('Erro ao importar atividades. Tente novamente.');
    }
  }

  // Limpar histórico
  clearHistory() {
    const confirmMessage = '⚠️ ATENÇÃO: Isso irá apagar TODAS as atividades e dados salvos.\n\n' +
                          'Esta ação não pode ser desfeita. Tem certeza?';
    
    if (confirm(confirmMessage)) {
      try {
        // Backup antes de limpar
        const activities = ActivityService.getAll();
        const categories = ActivityService.getCategories();
        
        const backupData = {
          activities: activities,
          categories: categories,
          backupDate: new Date().toISOString()
        };
        
        StorageService.set('focuslist_backup', backupData);
        
        // Limpar dados
        ActivityService.saveAll([]);
        StorageService.set(ActivityService.STORAGE_CATEGORIES, ['Estudo', 'Trabalho', 'Pessoal', 'Geral']);
        
        // Parar timer se estiver rodando
        this.timer.stopTimer();
        
        // Recarregar dados e atualizar UI
        this.loadData();
        this.updateActivitiesUI();
        this.updateStatsUI();
        this.updateTimerUI();
        
        console.log('Histórico limpo com sucesso!');
        alert('Histórico limpo com sucesso!');
        
      } catch (error) {
        console.error('Erro ao limpar histórico:', error);
        alert('Erro ao limpar histórico. Tente novamente.');
      }
    }
  }

  // Configurar listeners das configurações
  setupSettingsListeners() {
    const workTimeSlider = document.getElementById('work-time-slider');
    const breakTimeSlider = document.getElementById('break-time-slider');
    const workTimeDisplay = document.getElementById('work-time-display');
    const breakTimeDisplay = document.getElementById('break-time-display');
    const autoPauseToggle = document.getElementById('auto-pause-toggle');
    const saveButton = document.getElementById('save-settings');
    const resetButton = document.getElementById('reset-settings');

    // Carregar configurações atuais
    this.loadSettingsToUI();

    // Tempo de trabalho
    if (workTimeSlider && workTimeDisplay) {
      workTimeSlider.addEventListener('input', (e) => {
        const value = e.target.value;
        workTimeDisplay.textContent = `${value} min`;
      });
    }

    // Tempo de descanso
    if (breakTimeSlider && breakTimeDisplay) {
      breakTimeSlider.addEventListener('input', (e) => {
        const value = e.target.value;
        breakTimeDisplay.textContent = `${value} min`;
      });
    }

    // Pausar automaticamente
    if (autoPauseToggle) {
      autoPauseToggle.addEventListener('click', () => {
        autoPauseToggle.classList.toggle('active');
      });
    }

    // Salvar configurações
    if (saveButton) {
      saveButton.addEventListener('click', () => {
        this.saveSettings();
      });
    }

    // Restaurar padrão
    if (resetButton) {
      resetButton.addEventListener('click', () => {
        this.resetSettings();
      });
    }
  }

  // Carregar configurações para a UI
  loadSettingsToUI() {
    const workTimeSlider = document.getElementById('work-time-slider');
    const breakTimeSlider = document.getElementById('break-time-slider');
    const workTimeDisplay = document.getElementById('work-time-display');
    const breakTimeDisplay = document.getElementById('break-time-display');
    const autoPauseToggle = document.getElementById('auto-pause-toggle');

    if (workTimeSlider && workTimeDisplay) {
      const workTimeMinutes = this.timer.workTime / 60;
      workTimeSlider.value = workTimeMinutes;
      workTimeDisplay.textContent = `${workTimeMinutes} min`;
    }

    if (breakTimeSlider && breakTimeDisplay) {
      const breakTimeMinutes = this.timer.breakTime / 60;
      breakTimeSlider.value = breakTimeMinutes;
      breakTimeDisplay.textContent = `${breakTimeMinutes} min`;
    }

    if (autoPauseToggle) {
      if (this.timer.autoPauseOnBreak) {
        autoPauseToggle.classList.add('active');
      } else {
        autoPauseToggle.classList.remove('active');
      }
    }
  }

  // Salvar configurações
  saveSettings() {
    const workTimeSlider = document.getElementById('work-time-slider');
    const breakTimeSlider = document.getElementById('break-time-slider');
    const autoPauseToggle = document.getElementById('auto-pause-toggle');

    if (workTimeSlider) {
      this.timer.workTime = parseInt(workTimeSlider.value) * 60;
    }

    if (breakTimeSlider) {
      this.timer.breakTime = parseInt(breakTimeSlider.value) * 60;
    }

    if (autoPauseToggle) {
      this.timer.autoPauseOnBreak = autoPauseToggle.classList.contains('active');
    }

    this.timer.saveSettings();
    alert('Configurações salvas com sucesso!');
  }

  // Restaurar configurações padrão
  resetSettings() {
    if (confirm('Deseja restaurar as configurações padrão?')) {
      const workTimeSlider = document.getElementById('work-time-slider');
      const breakTimeSlider = document.getElementById('break-time-slider');
      const workTimeDisplay = document.getElementById('work-time-display');
      const breakTimeDisplay = document.getElementById('break-time-display');
      const autoPauseToggle = document.getElementById('auto-pause-toggle');

      // Valores padrão
      const defaultWorkTime = 25;
      const defaultBreakTime = 5;
      const defaultAutoPause = true;

      // Atualizar sliders
      if (workTimeSlider) {
        workTimeSlider.value = defaultWorkTime;
        this.timer.workTime = defaultWorkTime * 60;
      }
      if (workTimeDisplay) {
        workTimeDisplay.textContent = `${defaultWorkTime} min`;
      }

      if (breakTimeSlider) {
        breakTimeSlider.value = defaultBreakTime;
        this.timer.breakTime = defaultBreakTime * 60;
      }
      if (breakTimeDisplay) {
        breakTimeDisplay.textContent = `${defaultBreakTime} min`;
      }

      // Atualizar toggle
      if (autoPauseToggle) {
        if (defaultAutoPause) {
          autoPauseToggle.classList.add('active');
        } else {
          autoPauseToggle.classList.remove('active');
        }
        this.timer.autoPauseOnBreak = defaultAutoPause;
      }

      // Salvar configurações
      this.timer.saveSettings();
      alert('Configurações restauradas para os valores padrão!');
    }
  }

  // Configurar listeners do timer
  setupTimerListeners() {
    const pauseBtn = document.querySelector(".timer-controls .btn.warn");
    const resumeBtn = document.querySelector(".timer-controls .btn.primary");
    const completeBtn = document.querySelector(".timer-controls .btn.positive");

    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        this.timer.pauseTimer();
        this.updateTimerUI();
      });
    }

    if (resumeBtn) {
      resumeBtn.addEventListener("click", () => {
        this.timer.resumeTimer();
        this.updateTimerUI();
      });
    }

    if (completeBtn) {
      completeBtn.addEventListener("click", () => {
        this.timer.completeActivity();
        this.loadData();
        this.updateActivitiesUI();
        this.updateTimerUI();
      });
    }
  }

  // Atualizar UI do timer
  updateTimerUI() {
    const clock = document.querySelector(".clock");
    const timerTitle = document.querySelector(".timer-title");
    const pauseBtn = document.querySelector(".timer-controls .btn.warn");
    const resumeBtn = document.querySelector(".timer-controls .btn.primary");

    if (clock) {
      clock.textContent = this.timer.formatTimeLeft();
    }

    if (this.timer.currentActivityId) {
      const activity = ActivityService.getById(this.timer.currentActivityId);
      if (activity && timerTitle) {
        timerTitle.textContent = this.timer.isBreak
          ? `Descanso - ${activity.title}`
          : `Trabalhando em: ${activity.title}`;
      }

      // Atualizar botões
      if (this.timer.isRunning) {
        if (pauseBtn) pauseBtn.style.display = "inline-block";
        if (resumeBtn) resumeBtn.style.display = "none";
      } else {
        if (pauseBtn) pauseBtn.style.display = "none";
        if (resumeBtn) resumeBtn.style.display = "inline-block";
      }
    } else {
      if (timerTitle) timerTitle.textContent = "Nenhuma atividade ativa";
      if (pauseBtn) pauseBtn.style.display = "none";
      if (resumeBtn) resumeBtn.style.display = "none";
    }
  }

  // Atualizar UI das estatísticas
  updateStatsUI() {
    // Atualizar estatísticas gerais
    this.updateTotalActivities();
    this.updateTotalTime();
    this.updateCategoriesBreakdown();
    this.updateTimeMetrics();
  }

  // Atualizar total de atividades
  updateTotalActivities() {
    const totalElement = document.getElementById('total-activities');
    const periodElement = document.getElementById('activities-period');
    
    if (totalElement) {
      totalElement.textContent = this.stats.totalActivities;
    }
    
    if (periodElement) {
      periodElement.textContent = 'Esta semana';
    }
  }

  // Atualizar tempo total
  updateTotalTime() {
    const totalTimeElement = document.getElementById('total-time');
    const periodElement = document.getElementById('time-period');
    
    if (totalTimeElement) {
      totalTimeElement.textContent = StatsService.formatTime(this.stats.totalTimeSpent);
    }
    
    if (periodElement) {
      periodElement.textContent = 'Esta semana';
    }
  }

  // Atualizar breakdown por categorias
  updateCategoriesBreakdown() {
    const breakdownElement = document.getElementById('categories-breakdown');
    if (!breakdownElement) return;

    const categories = Object.keys(this.stats.byCategory);
    
    if (categories.length === 0) {
      breakdownElement.innerHTML = '<div class="stat-item"><span class="stat-category">Nenhuma atividade concluída</span></div>';
      return;
    }

    // Ordenar categorias por quantidade (maior primeiro)
    const sortedCategories = categories.sort((a, b) => 
      this.stats.byCategory[b].count - this.stats.byCategory[a].count
    );

    breakdownElement.innerHTML = sortedCategories.map(category => {
      const count = this.stats.byCategory[category].count;
      const percentage = this.stats.totalActivities > 0 ? 
        Math.round((count / this.stats.totalActivities) * 100) : 0;
      
      return `
        <div class="stat-item">
          <span class="stat-category">${category}</span>
          <span class="stat-percentage">${percentage}%</span>
        </div>
      `;
    }).join('');
  }

  // Atualizar métricas de tempo
  updateTimeMetrics() {
    const dailyAverageElement = document.getElementById('daily-average');
    const completedSessionsElement = document.getElementById('completed-sessions');
    const avgSessionTimeElement = document.getElementById('avg-session-time');

    // Média diária (últimos 7 dias)
    const daysInWeek = 7;
    const dailyAverage = this.stats.totalActivities > 0 ? 
      Math.floor(this.stats.totalTimeSpent / daysInWeek) : 0;

    if (dailyAverageElement) {
      dailyAverageElement.textContent = StatsService.formatTime(dailyAverage);
    }

    // Sessões completadas
    if (completedSessionsElement) {
      completedSessionsElement.textContent = this.stats.totalActivities;
    }

    // Tempo médio por sessão
    const avgSessionTime = this.stats.totalActivities > 0 ? 
      Math.floor(this.stats.totalTimeSpent / this.stats.totalActivities) : 0;

    if (avgSessionTimeElement) {
      avgSessionTimeElement.textContent = StatsService.formatTime(avgSessionTime);
    }
  }

  // Atualizar UI geral
  updateUI() {
    this.updateActivitiesUI();
    this.updateTimerUI();
    this.updateStatsUI();

    // Atualizar timer e atividades a cada segundo
    setInterval(() => {
      if (this.timer.isRunning) {
        this.updateTimerUI();
        // Atualizar tempo gasto na atividade ativa
        this.updateActiveActivityTime();
      }
    }, 1000);
  }

  // Atualizar tempo da atividade ativa (apenas no backend)
  updateActiveActivityTime() {
    if (this.timer.currentActivityId && !this.timer.isBreak) {
      const activity = ActivityService.getById(this.timer.currentActivityId);
      if (activity) {
        const timeSpent = Math.floor((Date.now() - this.timer.startTime + this.timer.pausedTime) / 1000);
        ActivityService.update(this.timer.currentActivityId, { timeSpent });
      }
    }
  }
}

// ===== INICIALIZAÇÃO =====

// Aguardar carregamento do DOM
document.addEventListener("DOMContentLoaded", () => {
  // Solicitar permissão para notificações
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }

  // Inicializar aplicação
  window.app = new AppState();

  console.log("FocusList iniciado com sucesso!");
});

// Exportar para uso global
window.FocusList = {
  ActivityService,
  TimerService,
  StatsService,
  StorageService,
};
