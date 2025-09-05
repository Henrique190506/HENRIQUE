// ====== Estado e persistência ======
const LS_KEYS = {
  usuarios: "app_usuarios",
  estoque: "app_estoque",
  historico: "app_historico",
  sessao: "app_sessao"
};

let usuarios = load(LS_KEYS.usuarios) || [
  { nome: "Admin", email: "admin@empresa.com", senha: "admin123", tipo: "admin" }
];
let estoque = load(LS_KEYS.estoque) || [];
let historico = load(LS_KEYS.historico) || [];
let logado = load(LS_KEYS.sessao) || null;

function save(key, value){ localStorage.setItem(key, JSON.stringify(value)); }
function load(key){ try{ return JSON.parse(localStorage.getItem(key)); } catch{ return null; } }

function setSessao(user){
  logado = user;
  save(LS_KEYS.sessao, user);
}
function clearSessao(){
  logado = null;
  localStorage.removeItem(LS_KEYS.sessao);
}

// ====== Utilidades ======
function agoraBR(){
  const d = new Date();
  return d.toLocaleString("pt-BR");
}
function uid(){ return Math.random().toString(36).slice(2,9); }

function ensureAdminVisibility(){
  const isAdmin = logado?.tipo === "admin";
  document.querySelectorAll(".admin-only").forEach(el => {
    el.classList.toggle("hidden", !isAdmin);
  });
}

function notify(msg){
  alert(msg); // simples; pode ser substituído por toast
}

// ====== Autenticação ======
document.getElementById("login-form").addEventListener("submit", function(e){
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const senha = document.getElementById("login-password").value;
  const user = usuarios.find(u => u.email.toLowerCase() === email.toLowerCase() && u.senha === senha);
  if(user){
    setSessao(user);
    document.getElementById("login-container").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    document.getElementById("current-user-name").textContent = user.nome;
    document.getElementById("current-user-role").textContent = user.tipo === "admin" ? "Admin" : "Usuário";
    ensureAdminVisibility();
    showSection("home"); // abre Home após login
    renderAll();
  } else {
    notify("Credenciais inválidas");
  }
});

// Se já estiver logado, restaura sessão
window.addEventListener("load", () => {
  if(logado){
    document.getElementById("login-container").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    document.getElementById("current-user-name").textContent = logado.nome;
    document.getElementById("current-user-role").textContent = logado.tipo === "admin" ? "Admin" : "Usuário";
    ensureAdminVisibility();
    showSection("home");
    renderAll();
  }
});

// Logout
document.getElementById("logout-btn").addEventListener("click", () => {
  clearSessao();
  location.reload();
});

// ====== Navegação ======
document.querySelectorAll(".menu-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".menu-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.getAttribute("data-target");
    showSection(target);
  });
});

function showSection(id){
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

// ====== Modal (genérico) ======
const modalOverlay = document.getElementById("modal-overlay");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const modalFooter = document.getElementById("modal-footer");
document.getElementById("modal-close").addEventListener("click", closeModal);

function openModal(title, bodyHTML, footerButtons = []){
  modalTitle.textContent = title;
  modalBody.innerHTML = bodyHTML;
  modalFooter.innerHTML = "";
  footerButtons.forEach(btn => {
    const b = document.createElement("button");
    b.className = btn.className || "secondary";
    b.textContent = btn.text;
    b.addEventListener("click", btn.onClick);
    modalFooter.appendChild(b);
  });
  modalOverlay.classList.remove("hidden");
}
function closeModal(){ modalOverlay.classList.add("hidden"); }

// ====== Estoque ======
function adicionarItem(item, quantidade, prateleira){
  estoque.push({ id: uid(), item, quantidade: Number(quantidade), prateleira });
  save(LS_KEYS.estoque, estoque);
  logMov("adicionar", item, quantidade, prateleira);
  renderEstoque();
  renderHome();
}

function editarItem(id, novo){
  const idx = estoque.findIndex(e => e.id === id);
  if(idx >= 0){
    estoque[idx] = { ...estoque[idx], ...novo, quantidade: Number(novo.quantidade) };
    save(LS_KEYS.estoque, estoque);
    logMov("editar", estoque[idx].item, novo.quantidade, estoque[idx].prateleira);
    renderEstoque();
    renderHome();
  }
}

function excluirItem(id){
  const idx = estoque.findIndex(e => e.id === id);
  if(idx >= 0){
    const it = estoque[idx];
    if(confirm(`Confirmar exclusão do item "${it.item}"?`)){
      estoque.splice(idx, 1);
      save(LS_KEYS.estoque, estoque);
      logMov("excluir", it.item, it.quantidade, it.prateleira);
      renderEstoque();
      renderHome();
    }
  }
}

function renderEstoque(){
  const tbody = document.querySelector("#estoque-table tbody");
  tbody.innerHTML = "";
  estoque.forEach(e => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${e.item}</td>
      <td>${e.quantidade}</td>
      <td>${e.prateleira || "-"}</td>
      <td>
        <button class="icon-btn" title="Editar" data-edit="${e.id}">✏️</button>
        <button class="icon-btn" title="Excluir" data-del="${e.id}">🗑️</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // listeners
  tbody.querySelectorAll("[data-edit]").forEach(btn => {
    btn.addEventListener("click", () => openEditItem(btn.getAttribute("data-edit")));
  });
  tbody.querySelectorAll("[data-del]").forEach(btn => {
    btn.addEventListener("click", () => excluirItem(btn.getAttribute("data-del")));
  });

  // Atualiza lista para retirada
  renderListaItens();
}

// Modal Adicionar Item
document.getElementById("btn-open-add-item").addEventListener("click", () => {
  openModal("Adicionar Item", `
    <label>Item
      <input id="m-item" placeholder="Nome do item" />
    </label>
    <label>Quantidade
      <input id="m-quantidade" type="number" min="0" placeholder="0" />
    </label>
    <label>Prateleira
      <input id="m-prateleira" placeholder="Ex.: A1" />
    </label>
  `, [
    { text: "Cancelar", className: "secondary", onClick: closeModal },
    { text: "Salvar", className: "primary", onClick: () => {
        const item = document.getElementById("m-item").value.trim();
        const quantidade = document.getElementById("m-quantidade").value;
        const prateleira = document.getElementById("m-prateleira").value.trim();
        if(!item || quantidade === "") return notify("Preencha os campos obrigatórios.");
        adicionarItem(item, quantidade, prateleira);
        closeModal();
      }
    }
  ]);
});

function openEditItem(id){
  const it = estoque.find(e => e.id === id);
  if(!it) return;
  openModal("Editar Item", `
    <label>Item
      <input id="m-item" value="${it.item}" />
    </label>
    <label>Quantidade
      <input id="m-quantidade" type="number" min="0" value="${it.quantidade}" />
    </label>
    <label>Prateleira
      <input id="m-prateleira" value="${it.prateleira || ""}" />
    </label>
  `, [
    { text: "Cancelar", className: "secondary", onClick: closeModal },
    { text: "Salvar", className: "primary", onClick: () => {
        const novo = {
          item: document.getElementById("m-item").value.trim(),
          quantidade: document.getElementById("m-quantidade").value,
          prateleira: document.getElementById("m-prateleira").value.trim(),
        };
        if(!novo.item || novo.quantidade === "") return notify("Preencha os campos obrigatórios.");
        editarItem(id, novo);
        closeModal();
      }
    }
  ]);
}

// ====== Retirada ======
document.getElementById("form-retirada").addEventListener("submit", (e) => {
  e.preventDefault();
  const nome = document.getElementById("retirada-item").value.trim();
  const qtd = Number(document.getElementById("retirada-qtd").value);
  const prat = document.getElementById("retirada-prateleira").value.trim();
  if(!nome || !qtd) return notify("Preencha o item e a quantidade.");

  const item = estoque.find(i => i.item.toLowerCase() === nome.toLowerCase() && (!prat || i.prateleira?.toLowerCase() === prat.toLowerCase()));
  if(!item) return notify("Item não encontrado na prateleira informada.");

  if(item.quantidade < qtd) return notify("Quantidade insuficiente em estoque.");

  item.quantidade -= qtd;
  save(LS_KEYS.estoque, estoque);
  logMov("retirada", item.item, qtd, prat || item.prateleira);

  renderEstoque();
  renderHome();
  addPreviewRetirada(item.item, qtd, prat || item.prateleira);
  e.target.reset();
});

function addPreviewRetirada(item, quantidade, prateleira){
  const tbody = document.querySelector("#retirada-preview tbody");
  const tr = document.createElement("tr");
  tr.innerHTML = `<td>${item}</td><td>${quantidade}</td><td>${prateleira || "-"}</td><td>${agoraBR()}</td>`;
  tbody.prepend(tr);
}

// Preencher datalist dos itens
function renderListaItens(){
  const dl = document.getElementById("lista-itens");
  const nomes = [...new Set(estoque.map(e => e.item))];
  dl.innerHTML = nomes.map(n => `<option value="${n}"></option>`).join("");
}

// ====== Usuários (Admin) ======
document.getElementById("btn-open-add-user").addEventListener("click", () => {
  openModal("Adicionar Usuário", `
    <label>Nome
      <input id="u-nome" placeholder="Nome" />
    </label>
    <label>E-mail
      <input id="u-email" type="email" placeholder="email@empresa.com" />
    </label>
    <label>Senha
      <input id="u-senha" type="password" placeholder="Senha" />
    </label>
    <label>Tipo
      <select id="u-tipo">
        <option value="usuario">Usuário</option>
        <option value="admin">Admin</option>
      </select>
    </label>
  `, [
    { text: "Cancelar", className: "secondary", onClick: closeModal },
    { text: "Salvar", className: "primary", onClick: () => {
        const nome = document.getElementById("u-nome").value.trim();
        const email = document.getElementById("u-email").value.trim();
        const senha = document.getElementById("u-senha").value;
        const tipo = document.getElementById("u-tipo").value;
        if(!nome || !email || !senha) return notify("Preencha todos os campos.");
        usuarios.push({ id: uid(), nome, email, senha, tipo });
        save(LS_KEYS.usuarios, usuarios);
        renderUsuarios();
        closeModal();
      }
    }
  ]);
});

function renderUsuarios(){
  const tbody = document.querySelector("#usuarios-table tbody");
  tbody.innerHTML = "";
  usuarios.forEach(u => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${u.nome}</td>
      <td>${u.email}</td>
      <td>${u.tipo}</td>
      <td>
        <button class="icon-btn" title="Editar" data-edit-user="${u.id || u.email}">✏️</button>
        <button class="icon-btn" title="Excluir" data-del-user="${u.id || u.email}">🗑️</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll("[data-edit-user]").forEach(btn => {
    btn.addEventListener("click", () => openEditUser(btn.getAttribute("data-edit-user")));
  });
  tbody.querySelectorAll("[data-del-user]").forEach(btn => {
    btn.addEventListener("click", () => excluirUsuario(btn.getAttribute("data-del-user")));
  });
}

function openEditUser(id){
  const u = usuarios.find(x => (x.id || x.email) === id);
  if(!u) return;
  openModal("Editar Usuário", `
    <label>Nome
      <input id="u-nome" value="${u.nome}" />
    </label>
    <label>E-mail
      <input id="u-email" type="email" value="${u.email}" />
    </label>
    <label>Senha
      <input id="u-senha" type="text" value="${u.senha}" />
    </label>
    <label>Tipo
      <select id="u-tipo">
        <option value="usuario" ${u.tipo==="usuario"?"selected":""}>Usuário</option>
        <option value="admin" ${u.tipo==="admin"?"selected":""}>Admin</option>
      </select>
    </label>
  `, [
    { text: "Cancelar", className: "secondary", onClick: closeModal },
    { text: "Salvar", className: "primary", onClick: () => {
        u.nome = document.getElementById("u-nome").value.trim();
        u.email = document.getElementById("u-email").value.trim();
        u.senha = document.getElementById("u-senha").value;
        u.tipo = document.getElementById("u-tipo").value;
        save(LS_KEYS.usuarios, usuarios);
        // Atualiza header se o usuário logado foi alterado
        if(logado && (logado.id === u.id || logado.email === u.email)){
          setSessao(u);
          document.getElementById("current-user-name").textContent = u.nome;
          document.getElementById("current-user-role").textContent = u.tipo === "admin" ? "Admin" : "Usuário";
          ensureAdminVisibility();
        }
        renderUsuarios();
        closeModal();
      }
    }
  ]);
}

function excluirUsuario(id){
  const idx = usuarios.findIndex(x => (x.id || x.email) === id);
  if(idx >= 0){
    const u = usuarios[idx];
    if(u.tipo === "admin" && usuarios.filter(x => x.tipo === "admin").length === 1){
      return notify("Não é possível excluir o único admin.");
    }
    if(confirm(`Confirmar exclusão do usuário "${u.nome}"?`)){
      usuarios.splice(idx, 1);
      save(LS_KEYS.usuarios, usuarios);
      renderUsuarios();
    }
  }
}

// ====== Histórico ======
function logMov(acao, item, quantidade, prateleira){
  historico.unshift({
    id: uid(),
    usuario: logado ? logado.nome : "—",
    acao, item, quantidade, prateleira: prateleira || "-",
    datahora: agoraBR()
  });
  save(LS_KEYS.historico, historico);
  renderHistorico();
}

function renderHistorico(){
  const tbody = document.querySelector("#historico-table tbody");
  tbody.innerHTML = "";
  historico.forEach(h => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${h.usuario}</td>
      <td>${h.acao}</td>
      <td>${h.item}</td>
      <td>${h.quantidade}</td>
      <td>${h.prateleira}</td>
      <td>${h.datahora}</td>
    `;
    tbody.appendChild(tr);
  });
}

// Exportações
document.getElementById("btn-exportar-csv").addEventListener("click", () => {
  const header = ["Usuario","Acao","Item","Quantidade","Prateleira","DataHora"];
  const rows = historico.map(h => [h.usuario, h.acao, h.item, h.quantidade, h.prateleira, h.datahora]);
  const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replaceAll('"','""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], {type: "text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "historico.csv"; a.click();
  URL.revokeObjectURL(url);
});

// Excel simples via TSV (compatível)
document.getElementById("btn-exportar-xlsx").addEventListener("click", () => {
  const header = ["Usuario","Acao","Item","Quantidade","Prateleira","DataHora"].join("\t");
  const rows = historico.map(h => [h.usuario, h.acao, h.item, h.quantidade, h.prateleira, h.datahora].join("\t"));
  const tsv = [header, ...rows].join("\n");
  const blob = new Blob([tsv], {type: "application/vnd.ms-excel"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "historico.xls"; a.click();
  URL.revokeObjectURL(url);
});

// ====== Dashboard (Home) ======
let chartPizza, chartBarras;

function renderHome(){
  // Métricas
  const itens = estoque.length;
  const qtdTotal = estoque.reduce((sum, e) => sum + Number(e.quantidade || 0), 0);
  const hoje = new Date().toLocaleDateString("pt-BR");
  const retiradasHoje = historico.filter(h => h.acao === "retirada" && h.datahora.startsWith(hoje)).length;
  const usuariosAtivos = usuarios.length;

  document.getElementById("metric-itens").textContent = itens;
  document.getElementById("metric-quantidade").textContent = qtdTotal;
  document.getElementById("metric-retiradas-hoje").textContent = retiradasHoje;
  document.getElementById("metric-usuarios").textContent = usuariosAtivos;

  // Pizza por prateleira
  const porPrateleira = {};
  estoque.forEach(e => {
    const k = e.prateleira || "-";
    porPrateleira[k] = (porPrateleira[k] || 0) + Number(e.quantidade || 0);
  });
  const pizzaLabels = Object.keys(porPrateleira);
  const pizzaData = Object.values(porPrateleira);

  // Barras top itens
  const top = [...estoque].sort((a,b) => b.quantidade - a.quantidade).slice(0, 7);
  const barrasLabels = top.map(t => t.item);
  const barrasData = top.map(t => t.quantidade);

  // Render charts
  const ctxPizza = document.getElementById("chart-pizza").getContext("2d");
  const ctxBarras = document.getElementById("chart-barras").getContext("2d");
  if(chartPizza) chartPizza.destroy();
  if(chartBarras) chartBarras.destroy();

  chartPizza = new Chart(ctxPizza, {
    type: "pie",
    data: {
      labels: pizzaLabels,
      datasets: [{
        data: pizzaData,
        backgroundColor: ["#16a34a", "#86efac", "#4ade80", "#22c55e", "#bbf7d0", "#34d399", "#065f46"]
      }]
    },
    options: { plugins: { legend: { position: "bottom" } } }
  });

  chartBarras = new Chart(ctxBarras, {
    type: "bar",
    data: {
      labels: barrasLabels,
      datasets: [{
        label: "Quantidade",
        data: barrasData,
        backgroundColor: "#16a34a"
      }]
    },
    options: {
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } }
    }
  });
}

// ====== Render geral ======
function renderHistoricoTableAndButtonsVisibility(){
  ensureAdminVisibility();
}

function renderAll(){
  renderEstoque();
  renderUsuarios();
  renderHistorico();
  renderListaItens();
  renderHome();
  renderHistoricoTableAndButtonsVisibility();
}

// ====== Helpers iniciais ======
function seedIfEmpty(){
  if(estoque.length === 0){
    estoque = [
      { id: uid(), item: "Cabo HDMI", quantidade: 12, prateleira: "A1" },
      { id: uid(), item: "Teclado USB", quantidade: 8, prateleira: "B2" },
      { id: uid(), item: "Mouse Óptico", quantidade: 15, prateleira: "B1" },
      { id: uid(), item: "Adaptador USB-C", quantidade: 5, prateleira: "A2" }
    ];
    save(LS_KEYS.estoque, estoque);
  }
  if(historico.length === 0){
    historico = [];
    save(LS_KEYS.historico, historico);
  }
  if(!usuarios.some(u => u.email === "admin@empresa.com")){
    usuarios.push({ nome: "Admin", email: "admin@empresa.com", senha: "admin123", tipo: "admin" });
    save(LS_KEYS.usuarios, usuarios);
  }
}
seedIfEmpty();