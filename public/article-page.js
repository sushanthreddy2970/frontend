const API =
  ["localhost", "127.0.0.1"].includes(location.hostname)
    ? "http://localhost:5001"
    : "https://loop-backend-1fb0.onrender.com";

const page = document.getElementById("articlePage");
const themeToggle = document.getElementById("themeToggle");

function setTheme(isDark) {
  document.body.classList.toggle("dark", isDark);
  themeToggle.textContent = isDark ? "☀️" : "🌙";
  themeToggle.setAttribute("aria-pressed", String(isDark));
}

setTheme(localStorage.getItem("loop-theme") === "dark");
themeToggle.addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark");
  setTheme(isDark);
  localStorage.setItem("loop-theme", isDark ? "dark" : "light");
});

function articleIdentifier() {
  const params = new URLSearchParams(location.search);
  if (params.get("id")) return params.get("id");
  const route = location.pathname.split("/").filter(Boolean).pop() || "";
  const separator = route.lastIndexOf("--");
  return separator === -1 ? decodeURIComponent(route) : decodeURIComponent(route.slice(separator + 2));
}

function articleImage(url) {
  return url ? url.replace("/upload/", "/upload/w_1800,c_limit,q_auto,f_auto/") : "";
}

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date(value))
    : "Recently";
}

function sanitizeArticleHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html || "";
  const allowed = new Set(["P", "BR", "H1", "H2", "H3", "H4", "BLOCKQUOTE", "OL", "UL", "LI", "STRONG", "EM", "U", "S", "A", "IMG", "PRE", "CODE", "SPAN", "DIV"]);

  template.content.querySelectorAll("*").forEach(element => {
    if (!allowed.has(element.tagName)) {
      element.replaceWith(...element.childNodes);
      return;
    }
    [...element.attributes].forEach(attribute => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      const allowedAttribute =
        (element.tagName === "A" && ["href", "target", "rel"].includes(name)) ||
        (element.tagName === "IMG" && ["src", "alt"].includes(name)) ||
        (name === "class" && value.split(/\s+/).every(item => item.startsWith("ql-")));
      const unsafeUrl = ["href", "src"].includes(name) && !/^(https?:|mailto:|\/)/i.test(value);
      if (!allowedAttribute || unsafeUrl) element.removeAttribute(attribute.name);
    });
  });
  template.content.querySelectorAll("a[target='_blank']").forEach(link => link.rel = "noopener noreferrer");
  return template.innerHTML;
}

function showError(message) {
  page.innerHTML = `
    <section class="article-not-found">
      <p class="article-kicker">THE LOOP</p>
      <h1>${message}</h1>
      <a class="article-back" href="/articles.html">Back to articles</a>
    </section>`;
}

function renderArticle(article) {
  const image = articleImage(article.thumbnail?.url);
  const category = article.category || "General";
  const author = article.author || "THE LOOP Editorial";
  const description = `Read ${article.title || "this story"} on THE LOOP.`;
  document.title = `${article.title || "Article"} — THE LOOP`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", description);

  page.innerHTML = `
    <article class="publication-article">
      <header class="article-header">
        <a class="article-back" href="/articles.html">← All articles</a>
        <p class="article-kicker">${category}</p>
        <h1></h1>
        <div class="article-byline">
          <span>By <strong></strong></span>
          <span aria-hidden="true">•</span>
          <time datetime="${article.createdAt || ""}">${formatDate(article.createdAt)}</time>
        </div>
      </header>
      ${image ? `<figure class="article-hero"><img src="${image}" alt=""></figure>` : ""}
      <section class="article-body"></section>
      <footer class="article-footer">
        <p>Thanks for reading THE LOOP.</p>
        <a class="article-back" href="/articles.html">Explore more stories</a>
      </footer>
    </article>`;

  page.querySelector("h1").textContent = article.title || "Untitled";
  page.querySelector(".article-byline strong").textContent = author;
  const hero = page.querySelector(".article-hero img");
  if (hero) hero.alt = article.title ? `Cover image for ${article.title}` : "Article cover image";
  page.querySelector(".article-body").innerHTML = sanitizeArticleHtml(article.content);
}

async function loadArticle() {
  const identifier = articleIdentifier();
  if (!identifier) return showError("We couldn’t find that story.");
  try {
    const response = await fetch(`${API}/articles/${encodeURIComponent(identifier)}`);
    if (response.status === 404) return showError("That story is no longer available.");
    if (!response.ok) throw new Error("Article request failed");
    renderArticle(await response.json());
  } catch (error) {
    console.error(error);
    showError("We couldn’t load this story right now.");
  }
}

loadArticle();
