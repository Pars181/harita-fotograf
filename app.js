/* global L, supabase, APP_CONFIG */

const elements = {
  authScreen: document.getElementById("auth-screen"),
  authForm: document.getElementById("auth-form"),
  authMessage: document.getElementById("auth-message"),
  loginButton: document.getElementById("login-button"),
  password: document.getElementById("password"),
  app: document.getElementById("app"),
  memoryCount: document.getElementById("memory-count"),
  openAddModal: document.getElementById("open-add-modal"),
  logoutButton: document.getElementById("logout-button"),
  locateButton: document.getElementById("locate-button"),
  memoryModal: document.getElementById("memory-modal"),
  memoryForm: document.getElementById("memory-form"),
  memoryTitle: document.getElementById("memory-title"),
  memoryDate: document.getElementById("memory-date"),
  memoryDescription: document.getElementById("memory-description"),
  memoryPhotos: document.getElementById("memory-photos"),
  photoPreview: document.getElementById("photo-preview"),
  selectedCoordinates: document.getElementById("selected-coordinates"),
  chooseOnMap: document.getElementById("choose-on-map"),
  saveMemoryButton: document.getElementById("save-memory-button"),
  memoryFormMessage: document.getElementById("memory-form-message"),
  galleryModal: document.getElementById("gallery-modal"),
  galleryTitle: document.getElementById("gallery-title"),
  galleryDate: document.getElementById("gallery-date"),
  galleryDescription: document.getElementById("gallery-description"),
  galleryGrid: document.getElementById("gallery-grid"),
  deleteMemoryButton: document.getElementById("delete-memory-button"),
  toast: document.getElementById("toast")
};

const state = {
  client: null,
  session: null,
  map: null,
  memories: [],
  markers: [],
  selectedLocation: null,
  temporaryMarker: null,
  activeMemory: null,
  mapSelectionMode: false
};

const DEFAULT_CENTER = [38.4237, 27.1428]; // İzmir
const STORAGE_BUCKET = "memory-photos";

function configIsValid() {
  return APP_CONFIG
    && APP_CONFIG.SUPABASE_URL
    && APP_CONFIG.SUPABASE_ANON_KEY
    && APP_CONFIG.LOGIN_EMAIL
    && !APP_CONFIG.SUPABASE_URL.includes("PROJE_ID")
    && !APP_CONFIG.SUPABASE_ANON_KEY.includes("SUPABASE_ANON_KEY")
    && !APP_CONFIG.LOGIN_EMAIL.includes("ORTAK_GIRIS_EMAILI");
}

function setMessage(element, message = "", type = "") {
  element.textContent = message;
  element.className = `form-message ${type}`.trim();
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.remove("hidden");
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => elements.toast.classList.add("hidden"), 2800);
}

function setLoading(button, isLoading, loadingText, normalText) {
  button.disabled = isLoading;
  button.textContent = isLoading ? loadingText : normalText;
}

function openModal(modal) {
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeModal(modal) {
  modal.classList.add("hidden");
  document.body.style.overflow = "hidden";
}

function formatDate(dateString) {
  if (!dateString) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date(`${dateString}T12:00:00`));
}

function safeFileName(fileName) {
  return fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .toLowerCase();
}

function initializeMap() {
  if (state.map) return;

  state.map = L.map("map", { zoomControl: true }).setView(DEFAULT_CENTER, 12);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(state.map);

  state.map.on("click", ({ latlng }) => {
    state.selectedLocation = { latitude: latlng.lat, longitude: latlng.lng };
    updateSelectedLocation();
    placeTemporaryMarker(latlng.lat, latlng.lng);

    if (state.mapSelectionMode) {
      state.mapSelectionMode = false;
      openModal(elements.memoryModal);
    } else {
      resetMemoryForm(false);
      openModal(elements.memoryModal);
    }
  });
}

function createHeartIcon() {
  return L.divIcon({
    className: "heart-marker-wrapper",
    html: '<div class="heart-marker"><span>♥</span></div>',
    iconSize: [42, 42],
    iconAnchor: [20, 40]
  });
}

function placeTemporaryMarker(latitude, longitude) {
  if (state.temporaryMarker) state.temporaryMarker.remove();
  state.temporaryMarker = L.marker([latitude, longitude], {
    icon: createHeartIcon(),
    opacity: 0.7
  }).addTo(state.map);
}

function updateSelectedLocation() {
  if (!state.selectedLocation) {
    elements.selectedCoordinates.textContent = "Henüz seçilmedi";
    return;
  }

  const { latitude, longitude } = state.selectedLocation;
  elements.selectedCoordinates.textContent = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

function clearMarkers() {
  state.markers.forEach((marker) => marker.remove());
  state.markers = [];
}

function renderMarkers() {
  clearMarkers();
  elements.memoryCount.textContent = String(state.memories.length);

  state.memories.forEach((memory) => {
    const marker = L.marker([memory.latitude, memory.longitude], {
      icon: createHeartIcon(),
      title: memory.title
    }).addTo(state.map);

    marker.on("click", () => openGallery(memory));
    state.markers.push(marker);
  });
}

async function loadMemories() {
  const { data, error } = await state.client
    .from("memories")
    .select("*, memory_photos(id, storage_path, created_at)")
    .order("memory_date", { ascending: false });

  if (error) {
    console.error(error);
    showToast("Anılar yüklenemedi.");
    return;
  }

  state.memories = data || [];
  renderMarkers();
}

async function getSignedPhotoUrl(storagePath) {
  const { data, error } = await state.client.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);

  if (error) throw error;
  return data.signedUrl;
}

async function openGallery(memory) {
  state.activeMemory = memory;
  elements.galleryTitle.textContent = memory.title;
  elements.galleryDate.textContent = formatDate(memory.memory_date).toUpperCase();
  elements.galleryDescription.textContent = memory.description || "";
  elements.galleryGrid.innerHTML = "<p>Fotoğraflar yükleniyor...</p>";
  openModal(elements.galleryModal);

  try {
    const photos = memory.memory_photos || [];
    const signedPhotos = await Promise.all(
      photos.map(async (photo) => ({
        ...photo,
        url: await getSignedPhotoUrl(photo.storage_path)
      }))
    );

    elements.galleryGrid.innerHTML = "";
    signedPhotos.forEach((photo) => {
      const link = document.createElement("a");
      link.href = photo.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const img = document.createElement("img");
      img.src = photo.url;
      img.alt = memory.title;
      img.loading = "lazy";

      link.appendChild(img);
      elements.galleryGrid.appendChild(link);
    });

    if (!signedPhotos.length) {
      elements.galleryGrid.innerHTML = "<p>Bu anıda fotoğraf bulunamadı.</p>";
    }
  } catch (error) {
    console.error(error);
    elements.galleryGrid.innerHTML = "<p>Fotoğraflar açılamadı.</p>";
  }
}

function resetMemoryForm(resetLocation = true) {
  elements.memoryForm.reset();
  elements.memoryDate.value = new Date().toISOString().slice(0, 10);
  elements.photoPreview.innerHTML = "";
  setMessage(elements.memoryFormMessage);

  if (resetLocation) {
    state.selectedLocation = null;
    updateSelectedLocation();
    if (state.temporaryMarker) {
      state.temporaryMarker.remove();
      state.temporaryMarker = null;
    }
  }
}

function previewPhotos() {
  elements.photoPreview.innerHTML = "";
  Array.from(elements.memoryPhotos.files || []).forEach((file) => {
    const image = document.createElement("img");
    image.src = URL.createObjectURL(file);
    image.alt = file.name;
    image.onload = () => URL.revokeObjectURL(image.src);
    elements.photoPreview.appendChild(image);
  });
}

async function uploadPhotos(memoryId, files) {
  const uploadedPaths = [];

  try {
    for (const file of files) {
      const storagePath = `${state.session.user.id}/${memoryId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
      const { error: uploadError } = await state.client.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, file, { cacheControl: "3600", upsert: false });

      if (uploadError) throw uploadError;
      uploadedPaths.push(storagePath);
    }

    const rows = uploadedPaths.map((storagePath) => ({
      memory_id: memoryId,
      storage_path: storagePath,
      created_by: state.session.user.id
    }));

    const { error: photoInsertError } = await state.client.from("memory_photos").insert(rows);
    if (photoInsertError) throw photoInsertError;
  } catch (error) {
    if (uploadedPaths.length) {
      await state.client.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
    }
    throw error;
  }
}

async function saveMemory(event) {
  event.preventDefault();
  setMessage(elements.memoryFormMessage);

  if (!state.selectedLocation) {
    setMessage(elements.memoryFormMessage, "Önce haritadan bir konum seçmelisin.", "error");
    return;
  }

  const files = Array.from(elements.memoryPhotos.files || []);
  if (!files.length) {
    setMessage(elements.memoryFormMessage, "En az bir fotoğraf seçmelisin.", "error");
    return;
  }

  setLoading(elements.saveMemoryButton, true, "Kaydediliyor...", "Anıyı kaydet");

  const payload = {
    title: elements.memoryTitle.value.trim(),
    description: elements.memoryDescription.value.trim(),
    memory_date: elements.memoryDate.value,
    latitude: state.selectedLocation.latitude,
    longitude: state.selectedLocation.longitude,
    created_by: state.session.user.id
  };

  try {
    const { data: memory, error: insertError } = await state.client
      .from("memories")
      .insert(payload)
      .select()
      .single();

    if (insertError) throw insertError;

    try {
      await uploadPhotos(memory.id, files);
    } catch (photoError) {
      await state.client.from("memories").delete().eq("id", memory.id);
      throw photoError;
    }

    closeModal(elements.memoryModal);
    resetMemoryForm(true);
    await loadMemories();
    showToast("Anınız kaydedildi ♥");
  } catch (error) {
    console.error(error);
    setMessage(elements.memoryFormMessage, error.message || "Anı kaydedilemedi.", "error");
  } finally {
    setLoading(elements.saveMemoryButton, false, "Kaydediliyor...", "Anıyı kaydet");
  }
}

async function deleteActiveMemory() {
  const memory = state.activeMemory;
  if (!memory) return;

  const confirmed = window.confirm(`“${memory.title}” anısını silmek istediğine emin misin?`);
  if (!confirmed) return;

  elements.deleteMemoryButton.disabled = true;
  elements.deleteMemoryButton.textContent = "Siliniyor...";

  try {
    const paths = (memory.memory_photos || []).map((photo) => photo.storage_path);
    if (paths.length) {
      const { error: storageError } = await state.client.storage.from(STORAGE_BUCKET).remove(paths);
      if (storageError) throw storageError;
    }

    const { error: deleteError } = await state.client.from("memories").delete().eq("id", memory.id);
    if (deleteError) throw deleteError;

    closeModal(elements.galleryModal);
    state.activeMemory = null;
    await loadMemories();
    showToast("Anı silindi.");
  } catch (error) {
    console.error(error);
    showToast("Anı silinemedi.");
  } finally {
    elements.deleteMemoryButton.disabled = false;
    elements.deleteMemoryButton.textContent = "Anıyı sil";
  }
}

async function login(event) {
  event.preventDefault();
  setMessage(elements.authMessage);
  setLoading(elements.loginButton, true, "Giriş yapılıyor...", "Giriş yap");

  try {
    const { data, error } = await state.client.auth.signInWithPassword({
      email: APP_CONFIG.LOGIN_EMAIL,
      password: elements.password.value
    });
    if (error) throw error;
    state.session = data.session;
  } catch (error) {
    console.error(error);
    setMessage(elements.authMessage, "Şifre hatalı.", "error");
  } finally {
    setLoading(elements.loginButton, false, "Giriş yapılıyor...", "Giriş yap");
  }
}

async function logout() {
  await state.client.auth.signOut();
}

function showAuthenticatedApp() {
  elements.authScreen.classList.add("hidden");
  elements.app.classList.remove("hidden");
  initializeMap();
  window.setTimeout(() => state.map.invalidateSize(), 50);
  loadMemories();
}

function showLoginScreen() {
  elements.app.classList.add("hidden");
  elements.authScreen.classList.remove("hidden");
  state.memories = [];
  clearMarkers();
}

function locateUser() {
  if (!navigator.geolocation) {
    showToast("Tarayıcın konum özelliğini desteklemiyor.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    ({ coords }) => state.map.flyTo([coords.latitude, coords.longitude], 15),
    () => showToast("Konum izni alınamadı."),
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function bindEvents() {
  elements.authForm.addEventListener("submit", login);
  elements.logoutButton.addEventListener("click", logout);
  elements.openAddModal.addEventListener("click", () => {
    resetMemoryForm(true);
    openModal(elements.memoryModal);
  });
  elements.memoryForm.addEventListener("submit", saveMemory);
  elements.memoryPhotos.addEventListener("change", previewPhotos);
  elements.deleteMemoryButton.addEventListener("click", deleteActiveMemory);
  elements.locateButton.addEventListener("click", locateUser);
  elements.chooseOnMap.addEventListener("click", () => {
    state.mapSelectionMode = true;
    closeModal(elements.memoryModal);
    showToast("Haritada istediğin noktaya tıkla.");
  });

  document.querySelectorAll("[data-close-modal]").forEach((element) => {
    element.addEventListener("click", () => {
      const modal = document.getElementById(element.dataset.closeModal);
      closeModal(modal);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeModal(elements.memoryModal);
    closeModal(elements.galleryModal);
  });
}

async function start() {
  bindEvents();
  elements.memoryDate.value = new Date().toISOString().slice(0, 10);

  if (!configIsValid()) {
    setMessage(
      elements.authMessage,
      "Önce config.js dosyasına Supabase bilgilerini ve ortak giriş e-postasını eklemelisin.",
      "error"
    );
    elements.loginButton.disabled = true;
    return;
  }

  state.client = supabase.createClient(APP_CONFIG.SUPABASE_URL, APP_CONFIG.SUPABASE_ANON_KEY);

  const { data: { session } } = await state.client.auth.getSession();
  state.session = session;
  if (session) showAuthenticatedApp();

  state.client.auth.onAuthStateChange((_event, sessionValue) => {
    state.session = sessionValue;
    if (sessionValue) showAuthenticatedApp();
    else showLoginScreen();
  });
}

start();
