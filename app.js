const STORAGE_KEY = "meu-rebanho.animals.v1";
const animalList = document.querySelector("#animal-list");
const animalCount = document.querySelector("#animal-count");
const searchInput = document.querySelector("#search-input");
const listMessage = document.querySelector("#list-message");
const filterBar = document.querySelector("#filter-bar");
const animalDialog = document.querySelector("#animal-dialog");
const animalForm = document.querySelector("#animal-form");
const detailDialog = document.querySelector("#detail-dialog");
const eventDialog = document.querySelector("#event-dialog");
const eventForm = document.querySelector("#event-form");
const installDialog = document.querySelector("#install-dialog");
const tagInput = document.querySelector("#tag-input");
const typeInput = document.querySelector("#type-input");
const nameInput = document.querySelector("#name-input");
const tagError = document.querySelector("#tag-error");
const typeError = document.querySelector("#type-error");

let storageLoadFailed = false;
let animals = loadAnimals();
let activeFilter = "all";
let editingId = null;
let selectedAnimalId = null;
let installPrompt = null;
let serviceWorkerRegistration = null;
let isRefreshingApp = false;
let appWasInstalled = false;

function loadAnimals() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("Formato de cadastro inválido.");
    return parsed
      .filter((animal) =>
        animal &&
        typeof animal.id === "string" &&
        typeof animal.tag === "string" &&
        typeof animal.type === "string"
      )
      .map((animal) => ({
        sex: "",
        birthDate: "",
        breed: "",
        motherTag: "",
        weightKg: "",
        milkLiters: "",
        events: [],
        ...animal,
        events: Array.isArray(animal.events) ? animal.events : [],
      }));
  } catch (error) {
    storageLoadFailed = true;
    console.error("Não foi possível carregar os cadastros salvos.", error);
    window.alert("Não foi possível abrir os cadastros salvos. Os dados continuam no aparelho, mas o arquivo de armazenamento precisa ser verificado.");
    return [];
  }
}

function saveAnimals() {
  if (storageLoadFailed) {
    window.alert("O armazenamento salvo não pôde ser lido. Não é seguro gravar alterações até que os dados sejam verificados.");
    return false;
  }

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
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatDate(value) {
  if (!value) return "Não informado";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Não informado";
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

function formatOptionalNumber(value) {
  if (value === "" || value === null || value === undefined || !Number.isFinite(Number(value))) return "";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(Number(value));
}

function getTodayForDateInput() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function animalStatus(animal) {
  if (animal.type === "Vaca" && animal.milkLiters !== "") {
    return `${escapeHtml(formatOptionalNumber(animal.milkLiters))} L de leite hoje`;
  }
  if (animal.birthDate) return `Nascida(o) em ${escapeHtml(formatDate(animal.birthDate))}`;
  if (animal.breed) return escapeHtml(animal.breed);
  return "Toque para ver a ficha";
}

function renderAnimals() {
  const query = searchInput.value.trim().toLocaleLowerCase("pt-BR");
  const filtered = animals
    .filter((animal) => activeFilter === "all" || animal.type === activeFilter)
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
      empty.innerHTML = "<h3>Nenhum resultado</h3><p>Confira o filtro, o nome ou o número do brinco e tente novamente.</p>";
      listMessage.textContent = `${animals.length} ${animals.length === 1 ? "animal cadastrado" : "animais cadastrados"} no aparelho`;
    }
    animalList.append(empty);
    return;
  }

  listMessage.textContent = `${filtered.length} ${filtered.length === 1 ? "animal" : "animais"} nesta lista`;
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
        <span class="animal-status">${animalStatus(animal)}</span>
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

function setAnimalFormError(message) {
  document.querySelector("#animal-form-error").textContent = message;
}

function updateTypeFields() {
  for (const field of document.querySelectorAll("[data-animal-type]")) {
    const supportedTypes = field.dataset.animalType.split(",");
    field.hidden = !supportedTypes.includes(typeInput.value);
  }
}

function openNewAnimal() {
  editingId = null;
  animalForm.reset();
  setTagError("");
  setTypeError("");
  setAnimalFormError("");
  document.querySelector("#form-title").textContent = "Novo animal";
  updateTypeFields();
  animalDialog.showModal();
  tagInput.focus();
}

function openEditAnimal(animal) {
  editingId = animal.id;
  animalForm.reset();
  setTagError("");
  setTypeError("");
  setAnimalFormError("");
  document.querySelector("#form-title").textContent = "Editar animal";
  tagInput.value = animal.tag;
  typeInput.value = animal.type;
  nameInput.value = animal.name || "";
  document.querySelector("#sex-input").value = animal.sex || "";
  document.querySelector("#birth-date-input").value = animal.birthDate || "";
  document.querySelector("#breed-input").value = animal.breed || "";
  document.querySelector("#mother-tag-input").value = animal.motherTag || "";
  document.querySelector("#weight-input").value = animal.weightKg ?? "";
  document.querySelector("#milk-input").value = animal.milkLiters ?? "";
  updateTypeFields();
  detailDialog.close();
  animalDialog.showModal();
  tagInput.focus();
}

function renderAnimalDetails(animal) {
  document.querySelector("#detail-title").textContent = animal.name || "Animal sem nome";
  const details = [
    ["Número do brinco", animal.tag],
    ["Tipo de animal", animal.type],
    ["Sexo", animal.sex || "Não informado"],
    ["Nascimento", formatDate(animal.birthDate)],
    ["Raça", animal.breed || "Não informada"],
  ];

  if (animal.motherTag) details.push(["Brinco da mãe", animal.motherTag]);
  if (animal.weightKg !== "") details.push(["Peso", `${formatOptionalNumber(animal.weightKg)} kg`]);
  if (animal.type === "Vaca" && animal.milkLiters !== "") {
    details.push(["Leite de hoje", `${formatOptionalNumber(animal.milkLiters)} litros`]);
  }

  document.querySelector("#animal-details").innerHTML = `
    <div class="detail-grid">
      ${details.map(([label, value]) => `
        <div class="detail-item">
          <p class="detail-label">${escapeHtml(label)}</p>
          <p class="detail-value">${escapeHtml(value)}</p>
        </div>
      `).join("")}
    </div>
  `;

  const eventList = document.querySelector("#event-list");
  eventList.replaceChildren();
  const events = [...animal.events].sort((first, second) => (second.date || "").localeCompare(first.date || ""));
  if (events.length === 0) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "Ainda não há anotações. Registre vacina, remédio, reprodução, parto, leite ou outra atividade.";
    eventList.append(empty);
    return;
  }

  for (const entry of events) {
    const eventCard = document.createElement("article");
    eventCard.className = "event-card";
    eventCard.innerHTML = `
      <span class="event-category">${escapeHtml(entry.category || "Anotação")}</span>
      <div class="event-card-heading">
        <h4 class="event-title">${escapeHtml(entry.title)}</h4>
        <time class="event-date" datetime="${escapeHtml(entry.date)}">${escapeHtml(formatDate(entry.date))}</time>
      </div>
      ${entry.description ? `<p class="event-description">${escapeHtml(entry.description)}</p>` : ""}
    `;
    eventList.append(eventCard);
  }
}

function openAnimalDetails(animal) {
  selectedAnimalId = animal.id;
  renderAnimalDetails(animal);
  detailDialog.showModal();
}

function updateSelectedAnimal(updatedAnimal) {
  const previousAnimals = animals;
  animals = animals.map((animal) => animal.id === updatedAnimal.id ? updatedAnimal : animal);
  if (!saveAnimals()) {
    animals = previousAnimals;
    return false;
  }
  return true;
}

animalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const tag = tagInput.value.trim();
  const type = typeInput.value;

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

  const weightKg = document.querySelector("#weight-input").value;
  const milkLiters = document.querySelector("#milk-input").value;
  if ((weightKg && Number(weightKg) < 0) || (milkLiters && Number(milkLiters) < 0)) {
    setAnimalFormError("Peso e produção de leite não podem ser negativos.");
    return;
  }

  setTagError("");
  setTypeError("");
  setAnimalFormError("");
  const currentAnimal = animals.find((animal) => animal.id === editingId);
  const now = new Date().toISOString();
  const updatedAnimal = {
    id: editingId || crypto.randomUUID(),
    tag,
    type,
    name: nameInput.value.trim(),
    sex: document.querySelector("#sex-input").value,
    birthDate: document.querySelector("#birth-date-input").value,
    breed: document.querySelector("#breed-input").value.trim(),
    motherTag: document.querySelector("#mother-tag-input").value.trim(),
    weightKg,
    milkLiters: type === "Vaca" ? milkLiters : "",
    events: currentAnimal ? currentAnimal.events : [],
    createdAt: currentAnimal ? currentAnimal.createdAt : now,
    updatedAt: currentAnimal ? now : undefined,
  };
  const previousAnimals = animals;
  animals = editingId
    ? animals.map((animal) => animal.id === editingId ? updatedAnimal : animal)
    : [...animals, updatedAnimal];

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

filterBar.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;

  activeFilter = button.dataset.filter;
  for (const filter of filterBar.querySelectorAll("[data-filter]")) {
    const isActive = filter === button;
    filter.classList.toggle("is-active", isActive);
    filter.setAttribute("aria-pressed", String(isActive));
  }
  renderAnimals();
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

document.querySelector("#add-event-button").addEventListener("click", () => {
  const animal = animals.find((entry) => entry.id === selectedAnimalId);
  if (!animal) return;

  detailDialog.close();
  eventForm.reset();
  document.querySelector("#event-title-error").textContent = "";
  document.querySelector("#event-date-input").value = getTodayForDateInput();
  document.querySelector("#event-title").textContent = `Anotação: ${animal.name || `Brinco ${animal.tag}`}`;
  eventDialog.showModal();
});

eventForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const titleInput = document.querySelector("#event-name-input");
  const dateInput = document.querySelector("#event-date-input");
  const error = document.querySelector("#event-title-error");
  if (!titleInput.value.trim()) {
    error.textContent = "Informe um título para a anotação.";
    titleInput.focus();
    return;
  }
  if (!dateInput.value) {
    dateInput.focus();
    return;
  }

  const animal = animals.find((entry) => entry.id === selectedAnimalId);
  if (!animal) return;
  const updatedAnimal = {
    ...animal,
    events: [
      ...animal.events,
      {
        id: crypto.randomUUID(),
        category: document.querySelector("#event-category-input").value,
        title: titleInput.value.trim(),
        date: dateInput.value,
        description: document.querySelector("#event-description-input").value.trim(),
        createdAt: new Date().toISOString(),
      },
    ],
  };

  if (!updateSelectedAnimal(updatedAnimal)) return;
  eventDialog.close();
  renderAnimals();
  openAnimalDetails(updatedAnimal);
});

tagInput.addEventListener("input", () => setTagError(""));
typeInput.addEventListener("change", () => {
  setTypeError("");
  updateTypeFields();
});
document.querySelector("#close-event").addEventListener("click", () => eventDialog.close());
document.querySelector("#cancel-event").addEventListener("click", () => eventDialog.close());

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
    ? "Atualizar app"
    : "Instalar app";
}

async function checkForAppUpdates() {
  const installStatus = document.querySelector("#install-status");
  document.querySelector("#install-title").textContent = "Atualizar Meu Rebanho";
  document.querySelector("#install-instructions").textContent = "Conecte-se à internet e toque em “Atualizar app”. Se houver uma versão nova, ela será instalada e o app será reaberto.";
  installStatus.textContent = "Procurando atualização...";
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

    let updateFound = false;
    let updateWorker = null;
    let resolveUpdate;
    const updateInstalled = new Promise((resolve) => {
      resolveUpdate = resolve;
    });
    const onUpdateFound = () => {
      updateWorker = serviceWorkerRegistration.installing;
      if (!updateWorker) return;
      updateFound = true;
      installStatus.textContent = "Nova versão encontrada. Instalando...";
      const onStateChange = () => {
        if (updateWorker.state === "activated") resolveUpdate(true);
        if (updateWorker.state === "redundant") resolveUpdate(false);
      };
      updateWorker.addEventListener("statechange", onStateChange);
      onStateChange();
    };
    serviceWorkerRegistration.addEventListener("updatefound", onUpdateFound, { once: true });

    await serviceWorkerRegistration.update();

    if (!updateWorker && serviceWorkerRegistration.installing) {
      onUpdateFound();
    }

    if (!updateFound) {
      installStatus.textContent = "O app já está na versão mais recente.";
      return;
    }

    const installed = await Promise.race([
      updateInstalled,
      new Promise((resolve) => window.setTimeout(() => resolve(false), 20000)),
    ]);

    if (installed) {
      installStatus.textContent = "Atualização instalada. Reabrindo o app...";
      window.setTimeout(() => window.location.reload(), 500);
      return;
    }

    installStatus.textContent = "A atualização ainda está sendo preparada. Feche e abra o app novamente com internet.";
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
