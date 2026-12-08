const STORAGE_KEY = "meu-rebanho.animals.v1";
const animalList = document.querySelector("#animal-list");
const animalCount = document.querySelector("#animal-count");
const searchInput = document.querySelector("#search-input");
const listMessage = document.querySelector("#list-message");
const animalDialog = document.querySelector("#animal-dialog");
const animalForm = document.querySelector("#animal-form");
const detailDialog = document.querySelector("#detail-dialog");
const installDialog = document.querySelector("#install-dialog");
const tagInput = document.querySelector("#tag-input");
const typeInput = document.querySelector("#type-input");
const nameInput = document.querySelector("#name-input");
const tagError = document.querySelector("#tag-error");
const typeError = document.querySelector("#type-error");

let animals = loadAnimals();
let editingId = null;
let selectedAnimalId = null;
let installPrompt = null;
let serviceWorkerRegistration = null;
let isRefreshingApp = false;
let appWasInstalled = false;

function loadAnimals() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return [];

  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("Formato de cadastro inválido.");
    return parsed.filter((animal) =>
      animal &&
      typeof animal.id === "string" &&
      typeof animal.tag === "string" &&
      typeof animal.type === "string"
    );
  } catch (error) {
    console.error("Não foi possível carregar os cadastros salvos.", error);
    window.alert("Não foi possível abrir os cadastros salvos. Os dados continuam no aparelho, mas o arquivo de armazenamento precisa ser verificado.");
    return [];
  }
}

function saveAnimals() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(animals));
    return true;
  } catch (error) {
    console.error("Não foi possível salvar os cadastros.", error);
    window.alert("Não foi possível salvar. Verifique o espaço disponível no aparelho e tente novamente.");
    return false;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function renderAnimals() {
  const query = searchInput.value.trim().toLocaleLowerCase("pt-BR");
  const filtered = animals
    .filter((animal) =>
      animal.tag.toLocaleLowerCase("pt-BR").includes(query) ||
      (animal.name || "").toLocaleLowerCase("pt-BR").includes(query)
    )
    .sort((first, second) => first.tag.localeCompare(second.tag, "pt-BR", { numeric: true }));

  animalCount.textContent = String(animals.length);
  animalList.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";

    if (animals.length === 0) {
      empty.innerHTML = "<h3>Nenhum animal cadastrado</h3><p>Toque em “Novo animal” para começar seu controle.</p>";
      listMessage.textContent = "";
    } else {
      empty.innerHTML = "<h3>Nenhum resultado</h3><p>Confira o nome ou o número do brinco e tente novamente.</p>";
      listMessage.textContent = `${animals.length} ${animals.length === 1 ? "animal cadastrado" : "animais cadastrados"}`;
    }
    animalList.append(empty);
    return;
  }

  listMessage.textContent = `${filtered.length} ${filtered.length === 1 ? "animal" : "animais"}`;
  for (const animal of filtered) {
    const card = document.createElement("button");
    card.className = "animal-card";
    card.type = "button";
    card.dataset.animalId = animal.id;
    card.setAttribute("aria-label", `Abrir ficha do brinco ${animal.tag}, ${animal.name || animal.type}`);
    card.innerHTML = `
      <span class="animal-avatar" aria-hidden="true">${escapeHtml(animal.type.slice(0, 1))}</span>
      <span class="animal-info">
        <span class="animal-name">${escapeHtml(animal.name || "Sem nome")}</span>
        <span class="animal-meta">
          <span class="tag-badge">Brinco ${escapeHtml(animal.tag)}</span>
          <span>${escapeHtml(animal.type)}</span>
        </span>
      </span>
      <span class="card-chevron" aria-hidden="true">›</span>
    `;
    animalList.append(card);
  }
}

function setTagError(message) {
  tagError.textContent = message;
  tagInput.setAttribute("aria-invalid", message ? "true" : "false");
}

function setTypeError(message) {
  typeError.textContent = message;
  typeInput.setAttribute("aria-invalid", message ? "true" : "false");
}

function openNewAnimal() {
  editingId = null;
  animalForm.reset();
  setTagError("");
  setTypeError("");
  document.querySelector("#form-title").textContent = "Novo animal";
  animalDialog.showModal();
  tagInput.focus();
}

function openEditAnimal(animal) {
  editingId = animal.id;
  animalForm.reset();
  setTagError("");
  setTypeError("");
  document.querySelector("#form-title").textContent = "Editar animal";
  tagInput.value = animal.tag;
  typeInput.value = animal.type;
  nameInput.value = animal.name || "";
  detailDialog.close();
  animalDialog.showModal();
  tagInput.focus();
}

function openAnimalDetails(animal) {
  selectedAnimalId = animal.id;
  document.querySelector("#detail-title").textContent = animal.name || "Animal sem nome";
  document.querySelector("#animal-details").innerHTML = `
    <div class="detail-grid">
      <div class="detail-item"><p class="detail-label">Número do brinco</p><p class="detail-value">${escapeHtml(animal.tag)}</p></div>
      <div class="detail-item"><p class="detail-label">Tipo de animal</p><p class="detail-value">${escapeHtml(animal.type)}</p></div>
      <div class="detail-item"><p class="detail-label">Nome</p><p class="detail-value">${escapeHtml(animal.name || "Não informado")}</p></div>
    </div>
  `;
  detailDialog.showModal();
}

animalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const tag = tagInput.value.trim();
  const type = typeInput.value;
  const name = nameInput.value.trim();

  if (!tag) {
    setTagError("Informe o número do brinco.");
    tagInput.focus();
    return;
  }

  const duplicate = animals.some((animal) => animal.tag === tag && animal.id !== editingId);
  if (duplicate) {
    setTagError("Já existe um animal com este número de brinco.");
    tagInput.focus();
    return;
  }

  if (!type) {
    setTypeError("Selecione o tipo do animal.");
    typeInput.focus();
    return;
  }

  setTagError("");
  setTypeError("");
  const now = new Date().toISOString();
  const updatedAnimals = editingId
    ? animals.map((animal) => animal.id === editingId ? { ...animal, tag, type, name, updatedAt: now } : animal)
    : [...animals, { id: crypto.randomUUID(), tag, type, name, createdAt: now }];

  const previousAnimals = animals;
  animals = updatedAnimals;
  if (!saveAnimals()) {
    animals = previousAnimals;
    return;
  }

  animalDialog.close();
  renderAnimals();
});

animalList.addEventListener("click", (event) => {
  const card = event.target.closest("[data-animal-id]");
  if (!card) return;
  const animal = animals.find((entry) => entry.id === card.dataset.animalId);
  if (animal) openAnimalDetails(animal);
});

searchInput.addEventListener("input", renderAnimals);
document.querySelector("#add-button").addEventListener("click", openNewAnimal);
document.querySelector("#close-form").addEventListener("click", () => animalDialog.close());
document.querySelector("#cancel-form").addEventListener("click", () => animalDialog.close());
document.querySelector("#close-detail").addEventListener("click", () => detailDialog.close());
document.querySelector("#edit-button").addEventListener("click", () => {
  const animal = animals.find((entry) => entry.id === selectedAnimalId);
  if (animal) openEditAnimal(animal);
});
document.querySelector("#delete-button").addEventListener("click", () => {
  const animal = animals.find((entry) => entry.id === selectedAnimalId);
  if (!animal || !window.confirm(`Excluir o animal do brinco ${animal.tag}?`)) return;

  const previousAnimals = animals;
  animals = animals.filter((entry) => entry.id !== selectedAnimalId);
  if (!saveAnimals()) {
    animals = previousAnimals;
    return;
  }

  detailDialog.close();
  selectedAnimalId = null;
  renderAnimals();
});

tagInput.addEventListener("input", () => setTagError(""));
typeInput.addEventListener("change", () => setTypeError(""));

function showInstallInstructions() {
  const userAgent = navigator.userAgent;
  const isAppleMobile = /iPhone|iPad|iPod/i.test(userAgent);
  const isAndroid = /Android/i.test(userAgent);
  const installStatus = document.querySelector("#install-status");
  installStatus.textContent = "";
  document.querySelector("#install-title").textContent = "Instalar no celular";
  document.querySelector("#install-instructions").textContent = isAppleMobile
    ? "No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”."
    : isAndroid
      ? "No Chrome atualizado, toque no menu ⋮ e escolha “Instalar app” ou “Adicionar à tela inicial”. Se usar outro navegador, procure “Instalar app” ou “Adicionar à tela inicial” no menu. O nome e o ícone exibidos serão Meu Rebanho."
      : "Para instalar no Android, abra este endereço no Chrome atualizado e escolha “Instalar app” ou “Adicionar à tela inicial” no menu ⋮. No iPhone, abra no Safari e use “Compartilhar” > “Adicionar à Tela de Início”.";
  installStatus.textContent = "A confirmação do navegador é normal. Confira se o endereço é souzadev1.github.io antes de instalar. Depois do primeiro acesso, o app pode funcionar sem internet.";
  installDialog.showModal();
}

function isAppInstalled() {
  return appWasInstalled || window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function updateInstallButton() {
  document.querySelector("#install-button").textContent = isAppInstalled()
    ? "Verificar atualização"
    : "Instalar app";
}

async function checkForAppUpdates() {
  const installStatus = document.querySelector("#install-status");
  document.querySelector("#install-title").textContent = "Atualizar Meu Rebanho";
  document.querySelector("#install-instructions").textContent = "Conecte-se à internet e toque em verificar. Se houver uma versão nova, o app será atualizado e reaberto automaticamente.";
  installStatus.textContent = "";
  installDialog.showModal();

  try {
    if (!("serviceWorker" in navigator)) {
      installStatus.textContent = "Este navegador não oferece atualização automática do app. Abra o endereço do Meu Rebanho no navegador para ver a versão mais recente.";
      return;
    }

    serviceWorkerRegistration = serviceWorkerRegistration || await navigator.serviceWorker.getRegistration();
    if (!serviceWorkerRegistration) {
      installStatus.textContent = "Não foi possível verificar a atualização agora. Conecte-se à internet e abra o app novamente.";
      return;
    }

    await serviceWorkerRegistration.update();
    installStatus.textContent = "Verificação concluída. Se houver uma versão nova, o app será reaberto com a atualização.";
  } catch (error) {
    console.error("Não foi possível verificar atualizações do app.", error);
    installStatus.textContent = "Não foi possível verificar agora. Confira sua conexão e tente novamente.";
  }
}

document.querySelector("#install-button").addEventListener("click", async () => {
  if (isAppInstalled()) {
    await checkForAppUpdates();
    return;
  }

  if (!installPrompt) {
    showInstallInstructions();
    return;
  }

  const prompt = installPrompt;
  installPrompt = null;
  const result = await prompt.prompt();
  if (result.outcome === "accepted") {
    document.querySelector("#install-status").textContent = "Instalação iniciada. O app Meu Rebanho ficará na tela inicial do aparelho.";
  } else {
    showInstallInstructions();
  }
});
document.querySelector("#close-install").addEventListener("click", () => installDialog.close());
document.querySelector("#install-ok").addEventListener("click", () => installDialog.close());

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  appWasInstalled = true;
  updateInstallButton();
  const installStatus = document.querySelector("#install-status");
  installStatus.textContent = "Meu Rebanho foi instalado. As atualizações serão aplicadas ao abrir o app com internet.";
});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || isRefreshingApp) return;
      isRefreshingApp = true;
      window.location.reload();
    });

    navigator.serviceWorker.register("./sw.js")
      .then(async (registration) => {
        serviceWorkerRegistration = registration;
        await registration.update();
      })
      .catch((error) => {
        console.error("Não foi possível preparar o acesso offline ou verificar atualizações.", error);
      });
  });
}

updateInstallButton();
const displayMode = window.matchMedia("(display-mode: standalone)");
if (displayMode.addEventListener) {
  displayMode.addEventListener("change", updateInstallButton);
} else {
  displayMode.addListener(updateInstallButton);
}
renderAnimals();
