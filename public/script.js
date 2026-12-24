const API =
  ["localhost", "127.0.0.1"].includes(location.hostname)
    ? "http://localhost:5001"
    : "https://loop-backend-1fb0.onrender.com";

const BATCH_SIZE = 6;
let allArticles = [];
let currentList = [];
let currentIndex = 0;
let isLoadingMore = false;

const articlesContainer = document.getElementById("articles");
const featuredSection = document.getElementById("featured");
const infiniteLoader = document.getElementById("infiniteLoader");
const searchInput = document.getElementById("search");
const sortSelect = document.getElementById("sort");
const filterButtons = document.querySelectorAll(".filter-btn");

const stripHtml = html => {
  const element = document.createElement("div");
  element.innerHTML = html || "";
  return (element.textContent || "").replace(/\s+/g, " ").trim();
};

const slugify = value =>
  (value || "article")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "article";

function articlePath(article) {
  const identity = article._id || article.slug;
  if (!identity) return "articles.html";
  const slug = article.slug || slugify(article.title);
  const route = `articles/${encodeURIComponent(slug)}--${encodeURIComponent(identity)}`;
  return location.protocol === "file:" ? `article.html?id=${encodeURIComponent(identity)}` : `/${route}`;
}

function articleImage(url, width, height) {
  return url
    ? url.replace("/upload/", `/upload/w_${width},h_${height},c_fill,q_auto,f_auto/`)
    : "";
}

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date(value))
    : "Recently";
}

function categoryClass(category) {
  return (category || "General").toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function createArticleCard(article, page) {
  const link = document.createElement("a");
  link.className = "article";
  link.href = articlePath(article);
  link.dataset.category = article.category || "General";
  link.setAttribute("aria-label", `Read ${article.title || "article"}`);

  const image = articleImage(article.thumbnail?.url, 500, 320);
  if (image) {
    const img = document.createElement("img");
    img.src = image;
    img.alt = article.title ? `Cover image for ${article.title}` : "Article cover image";
    img.loading = "lazy";
    link.appendChild(img);
  }

  const copy = document.createElement("div");
  copy.className = "article-card-copy";
  const title = document.createElement("h2");
  title.textContent = article.title || "Untitled";
  const excerpt = document.createElement("p");
  const words = stripHtml(article.content).slice(0, page === "home" ? 140 : 190);
  excerpt.textContent = words ? `${words}${words.length < stripHtml(article.content).length ? "…" : ""}` : "Read the full story.";
  copy.append(title, excerpt);
  link.appendChild(copy);
  return link;
}

function setLoadingCards() {
  articlesContainer.innerHTML = "";
  for (let index = 0; index < Math.min(BATCH_SIZE, 4); index += 1) {
    const skeleton = document.createElement("div");
    skeleton.className = "skeleton";
    articlesContainer.appendChild(skeleton);
  }
}

async function loadArticles() {
  if (!articlesContainer) return;
  setLoadingCards();
  try {
    const response = await fetch(`${API}/articles`);
    if (!response.ok) throw new Error("Could not load articles");
    allArticles = await response.json();
    applyFiltersAndRender();
  } catch (error) {
    console.error(error);
    articlesContainer.innerHTML = "<p class=\"articles-error\">Stories could not load right now. Please try again shortly.</p>";
  }
}

function applyFiltersAndRender() {
  if (!articlesContainer || !featuredSection) return;
  const searchTerm = (searchInput?.value || "").toLowerCase();
  const category = document.querySelector(".filter-btn.active")?.dataset.category || "all";
  const sortMode = sortSelect?.value || "newest";
  const page = document.body.dataset.page;

  currentList = allArticles
    .filter(article => {
      const searchable = `${article.title || ""} ${article.content || ""} ${article.category || ""}`.toLowerCase();
      return (category === "all" || (article.category || "General") === category) && searchable.includes(searchTerm);
    })
    .sort((a, b) => {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return sortMode === "newest" ? dateB - dateA : dateA - dateB;
    });

  if (page === "home") currentList = currentList.slice(0, 5);
  currentIndex = 0;
  articlesContainer.innerHTML = "";
  renderFeatured();
  renderSectionHeading(page);

  if (page === "home") {
    currentList.slice(1).forEach(article => articlesContainer.appendChild(createArticleCard(article, page)));
    if (infiniteLoader) infiniteLoader.style.display = "none";
    setupScrollReveal();
    return;
  }

  if (infiniteLoader) {
    infiniteLoader.style.display = "block";
    infiniteLoader.textContent = "Scroll to load more stories…";
  }
  loadNextBatch();
}

function renderSectionHeading(page) {
  document.querySelector(".section-separator")?.remove();
  const separator = document.createElement("div");
  separator.className = "section-separator";
  separator.textContent = page === "home" ? "Latest Articles" : "The LOOP Archive";
  articlesContainer.parentNode.insertBefore(separator, articlesContainer);
}

function renderFeatured() {
  featuredSection.innerHTML = "";
  const article = currentList[0];
  if (!article) return;
  const featured = document.createElement("a");
  featured.className = "featured-card";
  featured.href = articlePath(article);
  const image = articleImage(article.thumbnail?.url, 1400, 700);
  featured.innerHTML = `
    ${image ? `<img class="featured-image" src="${image}" alt="">` : ""}
    <span class="featured-meta">${article.category || "General"} · ${formatDate(article.createdAt)}</span>
    <span class="featured-copy"><span class="featured-title"></span><span class="featured-readmore">Read story <span aria-hidden="true">→</span></span></span>
  `;
  featured.querySelector(".featured-title").textContent = article.title || "Untitled";
  featuredSection.appendChild(featured);
}

function loadNextBatch() {
  if (document.body.dataset.page !== "articles" || isLoadingMore || !infiniteLoader) return;
  isLoadingMore = true;
  const nextArticles = currentList.slice(currentIndex, currentIndex + BATCH_SIZE);
  currentIndex += nextArticles.length;
  nextArticles.forEach(article => articlesContainer.appendChild(createArticleCard(article, "articles")));
  setupScrollReveal();
  isLoadingMore = false;
  infiniteLoader.textContent = currentIndex >= currentList.length ? "You’re all caught up." : "Scroll to load more stories…";
}

function setupScrollReveal() {
  const cards = document.querySelectorAll(".article:not(.visible)");
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  cards.forEach(card => observer.observe(card));
}

const toggle = document.getElementById("themeToggle");
function restoreTheme() {
  if (localStorage.getItem("loop-theme") === "dark") {
    document.body.classList.add("dark");
    if (toggle) {
      toggle.textContent = "☀️";
      toggle.setAttribute("aria-pressed", "true");
    }
  }
}
if (toggle) {
  toggle.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    toggle.textContent = isDark ? "☀️" : "🌙";
    toggle.setAttribute("aria-pressed", String(isDark));
    localStorage.setItem("loop-theme", isDark ? "dark" : "light");
  });
}
restoreTheme();

searchInput?.addEventListener("input", applyFiltersAndRender);
sortSelect?.addEventListener("change", applyFiltersAndRender);
filterButtons.forEach(button => button.addEventListener("click", () => {
  filterButtons.forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  applyFiltersAndRender();
}));

const scrollButton = document.getElementById("scrollTop");
window.addEventListener("scroll", () => {
  if (document.body.dataset.page === "articles" && window.innerHeight + window.scrollY >= document.body.offsetHeight - 400) {
    loadNextBatch();
  }
  if (scrollButton) scrollButton.style.display = window.scrollY > 200 ? "block" : "none";
});
scrollButton?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

if (articlesContainer) loadArticles();
