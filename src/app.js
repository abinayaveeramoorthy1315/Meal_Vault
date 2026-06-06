/* ============================================================
   CONSTANTS
============================================================ */
const BASE_URL = 'https://www.themealdb.com/api/json/v1/1';

/* ============================================================
   UTILITY HELPERS
============================================================ */

/** Shorthand for getElementById */
const $ = (id) => document.getElementById(id);

/** Show a brief toast notification */
function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

/** Returns a 3-dot loading spinner HTML string */
function loaderHTML() {
  return `
    <div class="loader-wrap">
      <div class="dot"></div>
      <div class="dot"></div>
      <div class="dot"></div>
    </div>`;
}

/** Returns an empty-state placeholder HTML string */
function emptyStateHTML(message = 'No meals found') {
  return `
    <div class="empty-state">
      <div class="icon">🍽</div>
      <h3>${message}</h3>
      <p>Try a different search or filter</p>
    </div>`;
}

/* ============================================================
   API FETCH WRAPPERS  (all use the fetch() API)
============================================================ */

/** Generic fetch wrapper — throws on network errors */
async function apiFetch(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Network error');
  return response.json();
}

/** Search meals by name  →  /search.php?s= */
async function searchByName(query) {
  return apiFetch(`${BASE_URL}/search.php?s=${encodeURIComponent(query)}`);
}

/** Search meals by first letter  →  /search.php?f= */
async function searchByLetter(letter) {
  return apiFetch(`${BASE_URL}/search.php?f=${letter}`);
}

/** Get all meal categories  →  /categories.php */
async function getCategories() {
  return apiFetch(`${BASE_URL}/categories.php`);
}

/** Filter meals by category  →  /filter.php?c= */
async function filterByCategory(category) {
  return apiFetch(`${BASE_URL}/filter.php?c=${encodeURIComponent(category)}`);
}

/** Filter meals by area/cuisine  →  /filter.php?a= */
async function filterByArea(area) {
  return apiFetch(`${BASE_URL}/filter.php?a=${encodeURIComponent(area)}`);
}

/** Get all areas list  →  /list.php?a=list */
async function getAreas() {
  return apiFetch(`${BASE_URL}/list.php?a=list`);
}

/** Get full meal details by ID  →  /lookup.php?i= */
async function getMealById(id) {
  return apiFetch(`${BASE_URL}/lookup.php?i=${id}`);
}

/** Fetch 12 random meals in parallel  →  /random.php × 12 */
async function getRandomMeals() {
  const promises = Array.from({ length: 12 }, () =>
    apiFetch(`${BASE_URL}/random.php`)
  );
  const results = await Promise.all(promises);
  return results.map((r) => r.meals[0]);
}

/* ============================================================
   RENDER FUNCTIONS
============================================================ */

/**
 * Renders a responsive grid of meal cards
 * @param {Array}    meals   - array of meal objects from API
 * @param {Function} labelFn - function returning the section title string
 */
function renderMealCards(meals, labelFn = null) {
  if (!meals || meals.length === 0) return emptyStateHTML();

  const sectionHeader = `
    <div class="section-header">
      <span class="section-title">${labelFn ? labelFn() : 'Meals'}</span>
      <span class="section-count">
        ${meals.length} result${meals.length !== 1 ? 's' : ''}
      </span>
    </div>`;

  const cards = meals.map((meal, index) => `
    <div
      class="meal-card"
      tabindex="0"
      data-id="${meal.idMeal}"
      style="animation-delay: ${Math.min(index, 15) * 0.04}s"
    >
      <div class="meal-img-wrap">
        <img
          src="${meal.strMealThumb}/preview"
          alt="${meal.strMeal}"
          loading="lazy"
        />
        ${meal.strCategory
          ? `<span class="meal-badge">${meal.strCategory}</span>` : ''}
        ${meal.strArea
          ? `<span class="meal-area-badge">${meal.strArea}</span>` : ''}
      </div>
      <div class="meal-info">
        <div class="meal-name">${meal.strMeal}</div>
        <div class="meal-meta">
          ${meal.strCategory ? `<span>🍴 ${meal.strCategory}</span>` : ''}
          ${meal.strArea     ? `<span>📍 ${meal.strArea}</span>`     : ''}
        </div>
      </div>
    </div>`
  ).join('');

  return sectionHeader + `<div class="meals-grid">${cards}</div>`;
}

/**
 * Renders the category cards grid
 * @param {Array} categories - array of category objects from API
 */
function renderCategories(categories) {
  const header = `
    <div class="section-header">
      <span class="section-title">Browse by Category</span>
      <span class="section-count">${categories.length} categories</span>
    </div>`;

  const cards = categories.map((cat, index) => `
    <div
      class="category-card"
      data-cat="${cat.strCategory}"
      style="animation-delay: ${index * 0.04}s"
    >
      <div class="cat-img-wrap">
        <img
          src="${cat.strCategoryThumb}"
          alt="${cat.strCategory}"
          loading="lazy"
        />
      </div>
      <div class="cat-info">
        <div class="cat-name">${cat.strCategory}</div>
        <div class="cat-desc">${cat.strCategoryDescription || ''}</div>
      </div>
    </div>`
  ).join('');

  return header + `<div class="categories-grid">${cards}</div>`;
}

/**
 * Renders the area chips row + meal grid below
 * @param {Array}  areas        - all area objects from API
 * @param {Array}  meals        - filtered meals for the selected area
 * @param {String} selectedArea - currently active area name
 */
function renderAreas(areas, meals, selectedArea) {
  const chips = areas.map((a) =>
    `<button
      class="area-chip ${a.strArea === selectedArea ? 'active' : ''}"
      data-area="${a.strArea}"
    >${a.strArea}</button>`
  ).join('');

  const mealsHTML = meals
    ? renderMealCards(meals, () => `${selectedArea} Cuisine`)
    : `<div class="empty-state">
         <div class="icon">🌍</div>
         <h3>Pick an area above</h3>
       </div>`;

  return `<div class="areas-scroll">${chips}</div>${mealsHTML}`;
}

/* ============================================================
   MODAL — OPEN & CLOSE
============================================================ */

/** Opens the detail modal and fetches full meal data by ID */
async function openMealModal(mealId) {
  const overlay = $('modalOverlay');
  overlay.classList.add('open');

  // Show loading state inside modal
  $('modalTitle').textContent        = 'Loading…';
  $('modalIngredients').innerHTML    = loaderHTML();
  $('modalInstructions').textContent = '';
  $('modalTags').innerHTML           = '';
  $('modalImg').src                  = '';

  try {
    const data = await getMealById(mealId);
    const meal = data.meals[0];

    // Hero image & title
    $('modalImg').src           = meal.strMealThumb;
    $('modalTitle').textContent = meal.strMeal;

    // Tags row — category, area, YouTube, source
    const tags = [];
    if (meal.strCategory) {
      tags.push(`<span class="modal-tag tag-category">${meal.strCategory}</span>`);
    }
    if (meal.strArea) {
      tags.push(`<span class="modal-tag tag-area">📍 ${meal.strArea}</span>`);
    }
    if (meal.strYoutube) {
      tags.push(
        `<a href="${meal.strYoutube}" target="_blank" class="modal-tag tag-youtube">▶ YouTube</a>`
      );
    }
    if (meal.strSource) {
      tags.push(
        `<a href="${meal.strSource}" target="_blank" class="modal-tag tag-source">🔗 Source</a>`
      );
    }
    $('modalTags').innerHTML = tags.join('');

    // Ingredients — API provides strIngredient1–20 + strMeasure1–20
    const ingredientItems = [];
    for (let n = 1; n <= 20; n++) {
      const ingredient = meal[`strIngredient${n}`];
      const measure    = meal[`strMeasure${n}`];
      if (ingredient && ingredient.trim()) {
        const thumbURL =
          `https://www.themealdb.com/images/ingredients/${encodeURIComponent(ingredient)}-Small.png`;
        ingredientItems.push(`
          <li>
            <img
              class="ingredient-img"
              src="${thumbURL}"
              alt="${ingredient}"
              onerror="this.style.display='none'"
            />
            <span class="ingredient-name">${ingredient}</span>
            <span class="ingredient-measure">${measure ? measure.trim() : '—'}</span>
          </li>`);
      }
    }
    $('modalIngredients').innerHTML =
      ingredientItems.length
        ? ingredientItems.join('')
        : '<li>No ingredients listed</li>';

    // Instructions
    $('modalInstructions').textContent =
      meal.strInstructions || 'No instructions available.';

  } catch (error) {
    showToast('Failed to load meal details');
    overlay.classList.remove('open');
  }
}

/** Closes the detail modal */
function closeModal() {
  $('modalOverlay').classList.remove('open');
}

// Close modal — via button, backdrop click, or Escape key
$('modalClose').addEventListener('click', closeModal);
$('modalOverlay').addEventListener('click', (e) => {
  if (e.target === $('modalOverlay')) closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

/* ============================================================
   EVENT DELEGATION — CONTENT AREA CLICKS
============================================================ */
$('contentArea').addEventListener('click', (e) => {
  // Click on a meal card → open its detail modal
  const mealCard = e.target.closest('.meal-card');
  if (mealCard) { openMealModal(mealCard.dataset.id); return; }

  // Click on a category card → load that category's meals
  const catCard = e.target.closest('.category-card');
  if (catCard) { loadCategoryMeals(catCard.dataset.cat); return; }

  // Click on an area chip → filter meals by that area
  const areaChip = e.target.closest('.area-chip');
  if (areaChip) { setActiveArea(areaChip.dataset.area); return; }
});

// Keyboard accessibility — Enter on a meal card opens the modal
$('contentArea').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const mealCard = e.target.closest('.meal-card');
    if (mealCard) openMealModal(mealCard.dataset.id);
  }
});

/* ============================================================
   STATE
============================================================ */
let currentMode = 'random';
let allAreas    = [];      // cached so we don't re-fetch
let currentArea = null;

/* ============================================================
   LOAD FUNCTIONS
============================================================ */

/** Load 12 random meals */
async function loadRandom() {
  $('contentArea').innerHTML = loaderHTML();
  try {
    const meals = await getRandomMeals();
    $('contentArea').innerHTML = renderMealCards(meals, () => "Today's Picks");
  } catch {
    $('contentArea').innerHTML = emptyStateHTML('Failed to load meals');
  }
}

/** Load all category cards */
async function loadCategories() {
  $('contentArea').innerHTML = loaderHTML();
  try {
    const data = await getCategories();
    $('contentArea').innerHTML = renderCategories(data.categories);
  } catch {
    $('contentArea').innerHTML = emptyStateHTML('Failed to load categories');
  }
}

/** Load meals for a specific category (triggered by category card click) */
async function loadCategoryMeals(category) {
  currentMode = 'cat-meals';
  setActiveTab(null);
  $('contentArea').innerHTML = loaderHTML();
  try {
    const data = await filterByCategory(category);
    $('contentArea').innerHTML = renderMealCards(data.meals, () => category);
  } catch {
    $('contentArea').innerHTML = emptyStateHTML('Failed to load');
  }
}

/** Load areas list + meals for the first (or specified) area */
async function loadAreas(selected = null) {
  $('contentArea').innerHTML = loaderHTML();
  try {
    if (!allAreas.length) {
      const data = await getAreas();
      allAreas = data.meals; // [{ strArea: 'British' }, ...]
    }
    currentArea = selected || allAreas[0].strArea;
    const mealData = await filterByArea(currentArea);
    $('contentArea').innerHTML = renderAreas(allAreas, mealData.meals, currentArea);
  } catch {
    $('contentArea').innerHTML = emptyStateHTML('Failed to load areas');
  }
}

/** Switch active area when a chip is clicked */
async function setActiveArea(area) {
  currentArea = area;
  $('contentArea').innerHTML = loaderHTML();
  try {
    const mealData = await filterByArea(area);
    $('contentArea').innerHTML = renderAreas(allAreas, mealData.meals, area);
  } catch {
    $('contentArea').innerHTML = emptyStateHTML();
  }
}

/** Load meals that start with a given letter */
async function loadByLetter(letter) {
  $('contentArea').innerHTML = loaderHTML();
  try {
    const data = await searchByLetter(letter);
    $('contentArea').innerHTML = renderMealCards(
      data.meals,
      () => `Meals starting with "${letter.toUpperCase()}"`
    );
  } catch {
    $('contentArea').innerHTML = emptyStateHTML();
  }
}

/* ============================================================
   SEARCH
============================================================ */
async function doSearch(query) {
  if (!query.trim()) return;
  setActiveTab(null);
  $('letterFilter').style.display = 'none';
  $('contentArea').innerHTML = loaderHTML();
  try {
    const data = await searchByName(query.trim());
    $('contentArea').innerHTML = renderMealCards(
      data.meals,
      () => `Results for "${query}"`
    );
  } catch {
    $('contentArea').innerHTML = emptyStateHTML('Search failed');
  }
}

$('searchBtn').addEventListener('click', () => {
  doSearch($('searchInput').value);
});
$('searchInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doSearch($('searchInput').value);
});

/* ============================================================
   LETTER FILTER — build A–Z buttons dynamically
============================================================ */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

$('letterFilter').innerHTML = ALPHABET.map((letter) =>
  `<button class="letter-btn" data-letter="${letter.toLowerCase()}">${letter}</button>`
).join('');

$('letterFilter').addEventListener('click', (e) => {
  const btn = e.target.closest('.letter-btn');
  if (!btn) return;
  // Highlight selected letter
  document.querySelectorAll('.letter-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  loadByLetter(btn.dataset.letter);
});

/* ============================================================
   FILTER TABS
============================================================ */

/** Highlights the active mode tab */
function setActiveTab(mode) {
  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

$('filterTabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;

  const mode = btn.dataset.mode;
  currentMode = mode;
  setActiveTab(mode);

  // Toggle letter row visibility
  $('letterFilter').style.display = mode === 'letter' ? 'flex' : 'none';

  if (mode === 'random')     loadRandom();
  if (mode === 'categories') loadCategories();
  if (mode === 'areas')      loadAreas();
  if (mode === 'letter') {
    // Show prompt, wait for user to pick a letter
    $('contentArea').innerHTML = `
      <div class="empty-state">
        <div class="icon">🔤</div>
        <h3>Pick a letter above</h3>
      </div>`;
    document.querySelectorAll('.letter-btn').forEach((b) => b.classList.remove('active'));
  }
});


// Dark Mode
const themeBtn = $("themeBtn");

themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
});


/* ============================================================
   INIT - load random meals on page load
============================================================ */
const voiceBtn = $("voiceBtn");

voiceBtn.addEventListener("click", () => {

    const recognition =
    new webkitSpeechRecognition();

    recognition.start();

    recognition.onstart = () => {
        console.log("Listening...");
    };

    recognition.onresult = (e) => {
        console.log(
            e.results[0][0].transcript
        );
    };

    recognition.onerror = (e) => {
        console.log("Error:", e.error);
    };
});



loadRandom();