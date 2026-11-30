const state = {
  publishedSnapshot: null,
  filter: "all",
  view: "grid",
  page: "selected",
  adminUnlocked: sessionStorage.getItem("wevCmsUnlocked") === "true",
  adminItemId: null,
  adminTrackId: null,
  catalogSource: "published",
  catalogSort: "releaseDate",
  catalogSearch: "",
  catalogTag: "all",
  activePreviewTrackId: null,
  activePreviewAudio: null,
  selectedTrackIds: new Set(),
  openProjectId: null,
  openProjectSurface: null,
  lastFocusedElement: null,
  data: null
};

const els = {
  selectedList: document.querySelector(".selected-list"),
  selectedProjectPanel: document.querySelector(".selected-project-panel"),
  filterBar: document.querySelector(".filter-bar"),
  archiveList: document.querySelector(".archive-list"),
  archiveProjectPanel: document.querySelector(".archive-layout .project-panel"),
  worksList: document.querySelector(".works-list"),
  videoList: document.querySelector(".video-list"),
  dateList: document.querySelector(".date-list"),
  projectModal: document.querySelector(".project-modal"),
  trackTable: document.querySelector(".track-table"),
  catalogTags: document.querySelector(".catalog-tags"),
  catalogSearch: document.querySelector(".catalog-search input"),
  catalogSourceButtons: document.querySelectorAll("[data-source]"),
  catalogSortButtons: document.querySelectorAll("[data-sort]"),
  selectedTracks: document.querySelector(".selected-tracks"),
  requestPanel: document.querySelector(".request-panel"),
  requestForm: document.querySelector(".request-form"),
  requestMail: document.querySelector(".request-mail"),
  adminArchiveEditor: document.querySelector(".admin-archive-editor"),
  adminGate: document.querySelector(".admin-gate"),
  adminLogin: document.querySelector(".admin-login"),
  adminLoginError: document.querySelector(".admin-login-error"),
  adminPanel: document.querySelector(".admin-panel"),
  adminItemSelect: document.querySelector(".admin-item-select"),
  adminTrackSelect: document.querySelector(".admin-track-select"),
  adminEditor: document.querySelector(".admin-editor"),
  adminExport: document.querySelector(".admin-export"),
  adminSaveStatus: document.querySelector(".admin-save-status"),
  adminActions: document.querySelectorAll("[data-admin-action]"),
};

async function loadArchive() {
  const response = await fetch("data/archive.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Archive content failed to load: ${response.status}`);
  }
  state.data = await response.json();
  state.publishedSnapshot = JSON.stringify(state.data);
  render();
  if (localStorage.getItem("wevArchiveDraft")) setSaveStatus("Published site loaded. A saved draft is available in the editor; it has not been applied.");
}

function render() {
  const { site, filters, items, videos, dates } = state.data;
  void site;
  syncCollectionDesignations();
  renderSelectedWorks(getSelectedWorks());
  renderWorks();
  renderFilters(filters);
  renderItems(mergeArchiveItems(getSelectedWorks(), items, videos));
  renderVideos(videos);
  renderDates(dates);
  renderCatalog();
  bindCatalogControls();
  renderPage();
}

function mergeArchiveItems(selectedWorks, items, videos = []) {
  const seen = new Set();
  const videoItems = videos.filter((video) => !items.some((item) => item.id === video.archiveItemId && item.showInArchive !== false)).map((video, index) => ({
    id: `video-${video.id}`,
    type: "video",
    year: video.year || String(video.date || video.publishedDate || "").slice(0, 4) || "video",
    date: video.date || video.publishedDate,
    title: video.title,
    thumbnail: video.thumbnail,
    dek: video.caption,
    description: "Selected public video embed.",
    links: [{ label: "youtube", url: video.url }],
    tags: ["video", "youtube"],
    video,
    image: video.thumbnail,
    blocks: [{ type: "youtube", id: video.id }],
    project: { headline: video.title, body: [], links: [{ label: "watch on YouTube", url: video.url }] },
    sortIndex: index
  }));
  return [...selectedWorks, ...items, ...videoItems].filter((item) => item.showInArchive !== false).filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  }).sort(sortByMostRecent);
}

function renderSelectedWorks(works) {
  if (!els.selectedList) return;
  els.selectedList.replaceChildren(...works.sort(sortByMostRecent).map((work) => renderItem(work, { selected: true })));
  bindImageLoading(els.selectedList);
}

function syncCollectionDesignations() {
  const selectedIds = new Set((state.data.selectedWorks || []).map((item) => item.id));
  const worksIds = new Set(state.data.sections?.works?.featuredIds || []);
  state.data.items.forEach((item) => {
    item.isSelectedWork = item.isSelectedWork || selectedIds.has(item.id);
    item.showInWorks = item.showInWorks || worksIds.has(item.id);
    if (item.showInArchive === undefined) item.showInArchive = true;
  });
  state.data.selectedWorks = getSelectedWorks();
  if (state.data.sections?.works) state.data.sections.works.featuredIds = getWorksItems().map((item) => item.id);
  if (!state.adminItemId && state.data.items.length) state.adminItemId = [...state.data.items].sort(sortByMostRecent)[0].id;
  if (!state.adminTrackId && state.data.licensing?.tracks?.length) state.adminTrackId = [...state.data.licensing.tracks].sort(sortTracksForAdmin)[0].id;
}

function getSelectedWorks() {
  return state.data.items.filter((item) => item.isSelectedWork);
}

function getWorksItems() {
  return state.data.items.filter((item) => item.showInWorks);
}

function sortByMostRecent(a, b) {
  const aTime = getSortTime(a);
  const bTime = getSortTime(b);
  if (aTime !== bTime) return bTime - aTime;
  return String(a.title || "").localeCompare(String(b.title || ""));
}

function sortTracksForAdmin(a, b) {
  const dateSort = String(b.releaseDate || "").localeCompare(String(a.releaseDate || ""));
  if (dateSort) return dateSort;
  return String(a.title || "").localeCompare(String(b.title || ""));
}

function getSortTime(item) {
  const raw = item.date || item.year || "";
  const match = String(raw).match(/\d{4}(?:-\d{2})?(?:-\d{2})?/);
  if (!match) return 0;
  const value = match[0].length === 4 ? `${match[0]}-12-31` : match[0].length === 7 ? `${match[0]}-28` : match[0];
  const time = new Date(`${value}T12:00:00`).getTime();
  return Number.isFinite(time) ? time : 0;
}

function renderWorks() {
  if (!els.worksList || !state.data.sections?.works) return;
  const archiveItems = mergeArchiveItems(getSelectedWorks(), state.data.items, state.data.videos);
  const byId = new Map(archiveItems.map((item) => [item.id, item]));
  const featured = getWorksItems().map((item) => byId.get(item.id) || item).filter(Boolean).sort(sortByMostRecent);
  els.worksList.replaceChildren(...featured.map(renderWorksTreeItem));
}

function renderWorksTreeItem(item) {
  const button = document.createElement("button");
  button.className = "works-tree-item";
  button.type = "button";
  button.innerHTML = `
    <span>${escapeHtml(item.title)}</span>
    <small>${escapeHtml([item.year, item.dek].filter(Boolean).join(" / "))}</small>
  `;
  button.addEventListener("click", () => openProject(item.id, "licensing"));
  return button;
}

function renderFilters(filters) {
  if (!els.filterBar) return;

  const filterButtons = filters.map((filter) => {
    const button = document.createElement("button");
    button.className = "filter-button";
    button.type = "button";
    button.textContent = filter;
    button.setAttribute("aria-pressed", String(filter === state.filter));
    button.addEventListener("click", () => {
      state.filter = filter;
      renderItems(mergeArchiveItems(getSelectedWorks(), state.data.items, state.data.videos));
      renderFilters(state.data.filters);
    });
    return button;
  });

  const viewToggle = document.createElement("div");
  viewToggle.className = "view-toggle";
  viewToggle.setAttribute("role", "group");
  viewToggle.setAttribute("aria-label", "View mode");
  ["list", "grid"].forEach((v) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "view-btn";
    btn.textContent = v;
    btn.setAttribute("aria-pressed", String(state.view === v));
    btn.addEventListener("click", () => {
      state.view = v;
      renderItems(mergeArchiveItems(getSelectedWorks(), state.data.items, state.data.videos));
      renderFilters(state.data.filters);
    });
    viewToggle.appendChild(btn);
  });

  els.filterBar.replaceChildren(...filterButtons, viewToggle);
}

function renderItems(items) {
  if (!els.archiveList) return;
  const visible = state.filter === "all" ? items : items.filter((item) => item.type === state.filter || (state.filter === "video" && item.archiveVideoId));
  if (state.view === "grid") {
    els.archiveList.classList.add("grid-mode");
    els.archiveList.replaceChildren(...visible.map(renderGridItem));
  } else {
    els.archiveList.classList.remove("grid-mode");
    els.archiveList.replaceChildren(...visible.map(renderItem));
  }
  bindImageLoading(els.archiveList);
}

function renderGridItem(item) {
  const card = document.createElement("article");
  card.className = "grid-item";
  card.dataset.type = item.type;
  const media = getPrimaryMedia(item);
  const youtubeId = item.video?.id || (item.blocks?.[0]?.type === "youtube" ? item.blocks[0].id : null);
  const src = item.thumbnail || media?.poster || (youtubeId ? `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg` : null) || (media?.kind !== "video" ? media?.src : null) || item.image || "assets/placeholder-release.svg";
  const ph = item.placeholder ? ` style="--ph:url(${item.placeholder})"` : "";
  card.innerHTML = `
    <div class="img-wrap"${ph}>
      <img class="grid-media" src="${escapeAttribute(src)}" alt="" loading="lazy" />
    </div>
    <div class="grid-copy">
      <span class="grid-type">${escapeHtml(item.type)} · ${escapeHtml(item.year)}</span>
      <h3>${escapeHtml(item.title)}</h3>
    </div>
  `;
  card.addEventListener("click", () => openProject(item.id, "archive"));
  return card;
}

function bindImageLoading(container) {
  container.querySelectorAll(".img-wrap img").forEach((img) => {
    const markLoaded = () => img.closest(".img-wrap")?.classList.add("img-loaded");
    if (img.complete && img.naturalWidth > 0) {
      markLoaded();
    } else {
      img.addEventListener("load", markLoaded, { once: true });
      // Re-check after a paint in case the browser already completed the load
      requestAnimationFrame(() => {
        if (img.complete && img.naturalWidth > 0) markLoaded();
      });
    }
  });
}

function renderItem(item, options = {}) {
  const article = document.createElement("article");
  article.className = options.selected ? "archive-item selected-work" : options.compact ? "archive-item works-item" : "archive-item";
  article.dataset.type = item.type;
  const media = renderItemMedia(item);
  article.innerHTML = `
    <div class="archive-copy">
      <div class="meta">
        <div>${escapeHtml(item.type)}</div>
        <div>${escapeHtml(item.year)}</div>
      </div>
      <div>
        <h3>${escapeHtml(item.title)}</h3>
        <p class="dek">${escapeHtml(item.dek)}</p>
        <p class="description">${escapeHtml(item.description)}</p>
        <div class="link-row" aria-label="Links">
          ${item.links.map((link) => renderLink(link, item)).join("")}
        </div>
        <div class="tag-row" aria-label="Tags">
          ${item.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
        </div>
        ${renderBlockSummary(item)}
      </div>
    </div>
    ${media}
  `;
  article.querySelectorAll("[data-action='open-project']").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      openProject(item.id, options.surface || (options.selected ? "selected" : "archive"));
    });
  });
  return article;
}

function renderItemMedia(item) {
  const media = getPrimaryMedia(item);
  if (item.video) return renderVideoEmbed(item.video);
  if (media?.kind === "video") {
    return `<video class="archive-media" src="${escapeAttribute(media.src)}" controls playsinline preload="metadata"${media.poster ? ` poster="${escapeAttribute(media.poster)}"` : ""}></video>`;
  }
  const src = media?.src || item.image || "assets/placeholder-release.svg";
  const ph = item.placeholder ? ` style="--ph:url(${item.placeholder})"` : "";
  return `<div class="img-wrap"${ph}><img class="archive-media" src="${escapeAttribute(src)}" alt="" loading="lazy" /></div>`;
}

function getPrimaryMedia(item) {
  if (Array.isArray(item.media) && item.media.length) return item.media[0];
  if (item.image) return { kind: "image", src: item.image };
  return null;
}

function renderBlockSummary(item) {
  const blocks = item.blocks || [];
  if (!blocks.length) return "";
  return `<div class="block-summary">${blocks.slice(0, 3).map((block) => `<span>${escapeHtml(block.type || "block")}</span>`).join("")}</div>`;
}

function createYoutubeEmbedUrl(video) {
  const embedUrl = new URL(`https://www.youtube.com/embed/${video.id}`);
  embedUrl.search = new URLSearchParams({
    autoplay: "1",
    mute: "1",
    playsinline: "1",
    rel: "0",
    modestbranding: "1",
    enablejsapi: "1",
    origin: window.location.origin
  }).toString();
  return embedUrl;
}

function renderVideoCard(video) {
  const article = document.createElement("article");
  article.className = "video-card";
  article.innerHTML = `
    ${renderVideoEmbed(video)}
    <a class="video-link" href="${escapeAttribute(video.url)}" target="_blank" rel="noreferrer">
      <span>${escapeHtml(video.title)}</span>
      <small>${escapeHtml(video.caption)} / open on youtube</small>
    </a>
  `;
  return article;
}

function renderVideos(videos) {
  if (!els.videoList) return;
  els.videoList.replaceChildren(...videos.map((video) => renderVideoCard(video)));
}

function renderDates(dates) {
  if (!els.dateList) return;
  els.dateList.replaceChildren(
    ...dates.map((date) => {
      const row = document.createElement("div");
      row.className = "date-row";
      row.innerHTML = `
        <time datetime="${escapeAttribute(date.date)}">${formatDate(date.date)}</time>
        <div>
          <strong>${escapeHtml(date.city)}</strong>
          <span>${escapeHtml([date.venue, date.status, date.tickets, date.age].filter(Boolean).join(" / "))}</span>
        </div>
      `;
      return row;
    })
  );
}

function renderVideoEmbed(video) {
  const embedUrl = createYoutubeEmbedUrl(video);
  return `<iframe class="video-embed archive-media" src="${escapeAttribute(embedUrl.href)}" title="${escapeAttribute(video.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy"></iframe>`;
}

function renderLink(link, item) {
  if (link.label?.toLowerCase() === "instagram source") return "";
  const action = link.action ? ` data-action="${escapeAttribute(link.action)}"` : "";
  const target = link.action ? "" : ' target="_blank" rel="noreferrer"';
  return `<a class="text-link" href="${escapeAttribute(link.url)}"${action}${target}>${escapeHtml(link.label)}</a>`;
}

function renderProjectDetail(item) {
  const phStyle = item.placeholder ? ` style="--ph:url(${item.placeholder})"` : "";
  return `
    <article class="project-detail">
      <div class="project-detail-media"${phStyle}>
        ${renderProjectMedia(item)}
        <button class="text-link button-link project-close" type="button" data-action="close-project">close</button>
      </div>
      ${renderProjectGallery(item)}
      <div class="project-detail-copy">
        <div class="meta">
          <div>${escapeHtml(item.type)}</div>
          <div>${escapeHtml(item.year)}</div>
        </div>
        <div class="project-copy-body">
          <h2>${escapeHtml(item.project?.headline || item.title)}</h2>
          ${(item.project?.body || []).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}
          ${renderProjectBlocks(item)}
          <div class="link-row" aria-label="Links">
            ${(item.project?.links || []).map((link) => `<a class="text-link" href="${escapeAttribute(link.url)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a>`).join("")}
          </div>
        </div>
      </div>
    </article>
  `;
}

function renderProjectGallery(item) {
  const photos = item.gallery;
  if (!photos || !photos.length) return "";
  return `
    <div class="project-gallery" role="list" aria-label="Photos">
      ${photos.map((src, i) => `
        <button class="project-gallery-thumb" type="button" data-gallery-index="${i}" data-action="open-gallery" aria-label="Photo ${i + 1} of ${photos.length}">
          <img src="${escapeAttribute(src)}" alt="" loading="lazy" />
        </button>
      `).join("")}
    </div>
  `;
}

function renderInstagramEmbed(block) {
  const match = /^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels)\/([A-Za-z0-9_-]+)\/?(?:[?#].*)?$/.exec(block.url || "");
  if (!match) return "";
  const postUrl = `https://www.instagram.com/p/${match[1]}/`;
  return `<figure class="instagram-figure"><iframe src="${postUrl}embed/" title="${escapeAttribute(block.caption || "Instagram campaign")}" loading="lazy" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe><figcaption><a class="text-link" href="${postUrl}" target="_blank" rel="noreferrer">View original on Instagram</a>${block.caption ? ` — ${escapeHtml(block.caption)}` : ""}</figcaption></figure>`;
}

function renderProjectMedia(item) {
  // If first block is a youtube embed, show it as the hero media
  const firstBlock = Array.isArray(item.blocks) && item.blocks[0];
  if (firstBlock?.type === "instagram") return renderInstagramEmbed(firstBlock);
  if (firstBlock?.type === "youtube") {
    const thumbUrl = escapeAttribute(item.thumbnail || item.image || `https://img.youtube.com/vi/${firstBlock.id}/maxresdefault.jpg`);
    return `<div class="yt-embed yt-hero" style="background-image:url(${thumbUrl});background-size:cover;background-position:center"><iframe src="https://www.youtube.com/embed/${escapeAttribute(firstBlock.id)}" title="${escapeAttribute(item.title)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
  }
  const media = getPrimaryMedia(item);
  if (media?.kind === "video") {
    return `<video src="${escapeAttribute(media.src)}" controls playsinline preload="metadata"${media.poster ? ` poster="${escapeAttribute(media.poster)}"` : ""}></video>`;
  }
  if (item.panorama) return `<div class="project-panorama" tabindex="0" role="region" aria-label="Scrollable panoramic product photos"><img src="${escapeAttribute(media?.src || item.image)}" alt="Wireframe hoodie photo sequence" /><span>Scroll to explore →</span></div>`;
  return `<img src="${escapeAttribute(media?.src || item.image || "assets/placeholder-release.svg")}" alt="" />`;
}

function renderProjectBlocks(item) {
  let blocks = item.blocks || [];
  if (!blocks.length) return "";
  // Skip first block if it's a youtube embed (already rendered as hero media)
  if (["youtube", "instagram"].includes(blocks[0]?.type)) blocks = blocks.slice(1);
  if (!blocks.length) return "";
  return `<div class="project-blocks">${blocks.map(renderProjectBlock).join("")}</div>`;
}

function renderProjectBlock(block) {
  if (block.type === "instagram") return renderInstagramEmbed(block);
  if (block.type === "image") return `<figure><img src="${escapeAttribute(block.src || "")}" alt="" /><figcaption>${escapeHtml(block.caption || "")}</figcaption></figure>`;
  if (block.type === "video") return `<figure><video src="${escapeAttribute(block.src || "")}" controls playsinline preload="metadata"${block.poster ? ` poster="${escapeAttribute(block.poster)}"` : ""}></video><figcaption>${escapeHtml(block.caption || "")}</figcaption></figure>`;
  if (block.type === "youtube") return `<figure class="yt-figure"><div class="yt-embed"><iframe src="https://www.youtube.com/embed/${escapeAttribute(block.id || "")}" title="${escapeAttribute(block.caption || "video")}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ""}</figure>`;
  if (block.type === "embed") return `<p><a class="text-link" href="${escapeAttribute(block.url || "#")}" target="_blank" rel="noreferrer">${escapeHtml(block.label || block.url || "embed")}</a></p>`;
  if (block.type === "quote") return `<blockquote>${escapeHtml(block.text || "")}</blockquote>`;
  if (block.type === "link") return `<p><a class="text-link" href="${escapeAttribute(block.url || "#")}" target="_blank" rel="noreferrer">${escapeHtml(block.label || block.url || "link")}</a></p>`;
  return `<p>${escapeHtml(block.text || "")}</p>`;
}

function bindProjectClose(panel) {
  panel.querySelectorAll("[data-action='close-project']").forEach((button) => {
    button.addEventListener("click", closeProject);
  });
}

function bindProjectGallery(panel) {
  const thumbs = panel.querySelectorAll("[data-action='open-gallery']");
  if (!thumbs.length) return;

  const photos = [...thumbs].map((t) => t.querySelector("img").src);

  let lightbox = document.getElementById("project-lightbox");
  if (!lightbox) {
    lightbox = document.createElement("div");
    lightbox.id = "project-lightbox";
    lightbox.hidden = true;
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-modal", "true");
    lightbox.setAttribute("aria-label", "Photo viewer");
    lightbox.innerHTML = `
      <div class="lightbox-backdrop"></div>
      <button class="lightbox-prev" type="button" aria-label="Previous photo">&#8592;</button>
      <div class="lightbox-img-wrap"><img class="lightbox-img" src="" alt="" /></div>
      <button class="lightbox-next" type="button" aria-label="Next photo">&#8594;</button>
      <button class="lightbox-close" type="button" aria-label="Close">&#x2715;</button>
      <div class="lightbox-counter"></div>
    `;
    document.body.appendChild(lightbox);
  }

  const img = lightbox.querySelector(".lightbox-img");
  const counter = lightbox.querySelector(".lightbox-counter");
  let current = 0;

  function showPhoto(index) {
    current = (index + photos.length) % photos.length;
    img.src = photos[current];
    counter.textContent = `${current + 1} / ${photos.length}`;
    lightbox.hidden = false;
    document.body.classList.add("lightbox-open");
  }

  function closeLightbox() {
    lightbox.hidden = true;
    document.body.classList.remove("lightbox-open");
  }

  thumbs.forEach((btn) => {
    btn.addEventListener("click", () => showPhoto(parseInt(btn.dataset.galleryIndex, 10)));
  });

  lightbox.querySelector(".lightbox-backdrop").onclick = closeLightbox;
  lightbox.querySelector(".lightbox-close").onclick = closeLightbox;
  lightbox.querySelector(".lightbox-prev").onclick = () => showPhoto(current - 1);
  lightbox.querySelector(".lightbox-next").onclick = () => showPhoto(current + 1);

  lightbox._keyHandler && document.removeEventListener("keydown", lightbox._keyHandler);
  lightbox._keyHandler = (e) => {
    if (lightbox.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeLightbox(); }
    if (e.key === "ArrowLeft") showPhoto(current - 1);
    if (e.key === "ArrowRight") showPhoto(current + 1);
  };
  document.addEventListener("keydown", lightbox._keyHandler);
}

function bindProjectMedia(panel) {
  const img = panel.querySelector(".project-detail-media img");
  if (!img) return;
  const media = img.closest(".project-detail-media");
  if (!media) return;
  const mark = () => media.classList.add("media-loaded");
  if (img.complete && img.naturalWidth) mark();
  else img.addEventListener("load", mark, { once: true });
}

function openProject(id, surface = "archive") {
  const archiveItems = mergeArchiveItems(getSelectedWorks(), state.data.items, state.data.videos);
  const item = archiveItems.find((entry) => entry.id === id);
  if (!item || !item.project) return;

  state.openProjectId = id;
  state.openProjectSurface = surface;

  if (surface === "selected" && els.selectedList && els.selectedProjectPanel) {
    els.selectedList.hidden = true;
    els.selectedProjectPanel.hidden = false;
    els.selectedProjectPanel.innerHTML = renderProjectDetail(item);
    bindProjectClose(els.selectedProjectPanel);
    bindProjectGallery(els.selectedProjectPanel);
    bindProjectMedia(els.selectedProjectPanel);
    els.selectedProjectPanel.scrollIntoView({ block: "start" });
    return;
  }

  if (!els.archiveList || !els.filterBar || !els.archiveProjectPanel) return;
  if (surface !== "archive") {
    openProjectModal(item);
    return;
  }
  els.archiveList.hidden = true;
  els.filterBar.hidden = true;
  els.archiveProjectPanel.hidden = false;
  els.archiveProjectPanel.innerHTML = renderProjectDetail(item);
  bindProjectClose(els.archiveProjectPanel);
  bindProjectGallery(els.archiveProjectPanel);
  bindProjectMedia(els.archiveProjectPanel);
}

function openProjectModal(item) {
  if (!els.projectModal) return;
  state.lastFocusedElement = document.activeElement;
  document.body.classList.add("modal-open");
  const panel = els.projectModal.querySelector(".project-panel");
  panel.innerHTML = renderProjectDetail(item);
  bindProjectClose(els.projectModal);
  bindProjectGallery(panel);
  bindProjectMedia(panel);
  els.projectModal.hidden = false;
}

function closeProject() {
  state.openProjectId = null;
  const surface = state.openProjectSurface;
  state.openProjectSurface = null;

  if (surface === "selected" && els.selectedProjectPanel && els.selectedList) {
    els.selectedProjectPanel.hidden = true;
    els.selectedProjectPanel.replaceChildren();
    els.selectedList.hidden = false;
    requestAnimationFrame(() => bindImageLoading(els.selectedList));
    return;
  }

  if (!els.archiveProjectPanel || !els.archiveList || !els.filterBar) return;
  if (els.projectModal && !els.projectModal.hidden) {
    els.projectModal.hidden = true;
    els.projectModal.querySelector(".project-panel")?.replaceChildren();
    document.body.classList.remove("modal-open");
    state.lastFocusedElement?.focus?.();
    return;
  }
  els.archiveProjectPanel.hidden = true;
  els.archiveProjectPanel.replaceChildren();
  els.archiveList.hidden = false;
  els.filterBar.hidden = false;
  // Re-bind image loading: lazy images may have paused while the list was hidden
  requestAnimationFrame(() => bindImageLoading(els.archiveList));
}

function renderCatalog() {
  if (!els.trackTable) return;
  const tracks = getVisibleTracks();
  renderCatalogButtons();
  renderCatalogTags();
  renderTracks(tracks);
  renderSelectedTracks();
  renderAdminGate();
  renderAdminArchiveEditor();
  renderAdminEditor();
}

function renderAdminArchiveEditor() {
  if (!els.adminArchiveEditor) return;
  if (!state.adminUnlocked) {
    els.adminArchiveEditor.replaceChildren();
    return;
  }
  renderAdminPicker();
  const item = state.data.items.find((entry) => entry.id === state.adminItemId) || state.data.items[0];
  if (!item) return;
  state.adminItemId = item.id;
  const article = document.createElement("article");
  article.className = "admin-item";
  article.dataset.itemId = item.id;
  article.innerHTML = `
    <div class="admin-item-head">
      ${item.image ? `<img class="admin-item-thumb" src="${escapeAttribute(item.image)}" alt="" />` : `<div class="admin-item-thumb admin-item-thumb-empty"></div>`}
      <div>
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml([item.type, item.year].filter(Boolean).join(" / "))}</span>
        <span class="admin-item-id">${escapeHtml(item.id)}</span>
      </div>
    </div>
    <div class="admin-designations" aria-label="Site placement">
      <label><input data-item-flag="showInArchive" type="checkbox" ${item.showInArchive !== false ? "checked" : ""} /> <span>archive</span></label>
      <label><input data-item-flag="isSelectedWork" type="checkbox" ${item.isSelectedWork ? "checked" : ""} /> <span>selected work</span></label>
      <label><input data-item-flag="showInWorks" type="checkbox" ${item.showInWorks ? "checked" : ""} /> <span>sync/licensing work</span></label>
    </div>
    <label><span>title</span><input data-item-field="title" value="${escapeAttribute(item.title || "")}" /></label>
    <label><span>type</span><select data-item-field="type">${state.data.filters.filter((filter) => filter !== "all").map((filter) => `<option>${escapeHtml(filter)}</option>`).join("")}</select></label>
    <label><span>date / year</span><input data-item-field="date" value="${escapeAttribute(item.date || item.year || "")}" /></label>
    <label class="wide"><span>dek</span><input data-item-field="dek" value="${escapeAttribute(item.dek || "")}" /></label>
    <label class="wide"><span>description</span><textarea data-item-field="description" rows="3">${escapeHtml(item.description || "")}</textarea></label>
    <label class="wide"><span>body text</span><textarea data-item-field="projectBody" rows="5" placeholder="Full text shown when project opens. Separate paragraphs with a blank line.">${escapeHtml((item.project?.body || []).join("\n\n"))}</textarea></label>
    <label class="wide"><span>tags</span><input data-item-field="tags" value="${escapeAttribute((item.tags || []).join(", "))}" /></label>
    <label class="wide"><span>links</span><textarea data-item-field="links" rows="3">${escapeHtml(formatLinksForEdit(item.links || []))}</textarea></label>
    <div class="admin-block-editor wide">
      <div class="admin-block-header">
        <span>content blocks</span>
        <button class="catalog-button" type="button" data-add-block>add block</button>
      </div>
      <div class="admin-block-list">${renderAdminBlockRows(item)}</div>
    </div>
    <label class="wide media-upload"><span>upload image / video</span><input data-item-upload type="file" accept="image/*,video/*" /></label>
    <div class="media-bin">${renderAdminMediaBin(item)}</div>
  `;
  article.querySelector("[data-item-field='type']").value = item.type;
  article.querySelectorAll("[data-item-field]").forEach((input) => {
    input.addEventListener("change", handleArchiveItemChange);
  });
  article.querySelectorAll("[data-item-flag]").forEach((input) => {
    input.addEventListener("change", handleArchiveFlagChange);
  });
  article.querySelectorAll("[data-block-field]").forEach((input) => {
    input.addEventListener("change", handleBlockChange);
  });
  article.querySelectorAll("[data-delete-block]").forEach((button) => {
    button.addEventListener("click", handleDeleteBlock);
  });
  article.querySelector("[data-add-block]").addEventListener("click", handleAddBlock);
  article.querySelector("[data-item-upload]").addEventListener("change", handleArchiveUpload);
  article.querySelectorAll("[data-remove-media]").forEach((button) => {
    button.addEventListener("click", handleRemoveMedia);
  });
  els.adminArchiveEditor.replaceChildren(article);
}

function renderAdminGate() {
  if (!els.adminGate || !els.adminPanel) return;
  els.adminGate.hidden = state.adminUnlocked;
  els.adminPanel.hidden = !state.adminUnlocked;
}

function renderAdminPicker() {
  if (!els.adminItemSelect) return;
  const items = [...state.data.items].sort(sortByMostRecent);
  els.adminItemSelect.replaceChildren(
    ...items.map((item) => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = [item.date || item.year, item.title, item.type].filter(Boolean).join(" / ");
      return option;
    })
  );
  els.adminItemSelect.value = state.adminItemId || items[0]?.id || "";
}

function renderAdminTrackPicker() {
  if (!els.adminTrackSelect) return;
  const tracks = [...state.data.licensing.tracks].sort(sortTracksForAdmin);
  els.adminTrackSelect.replaceChildren(
    ...tracks.map((track) => {
      const option = document.createElement("option");
      option.value = track.id;
      option.textContent = [track.releaseDate, track.title, track.release].filter(Boolean).join(" / ");
      return option;
    })
  );
  els.adminTrackSelect.value = state.adminTrackId || tracks[0]?.id || "";
}

function renderAdminBlockRows(item) {
  const blocks = getEditableBlocks(item);
  if (!blocks.length) return `<p class="empty-note">No content blocks yet.</p>`;
  return blocks.map((block, index) => `
    <div class="admin-block-row" data-block-index="${index}">
      <select data-block-field="type">
        ${["text", "quote", "link", "embed", "image", "video", "youtube", "instagram"].map((type) => `<option ${block.type === type ? "selected" : ""}>${type}</option>`).join("")}
      </select>
      <input data-block-field="text" value="${escapeAttribute(block.text || block.caption || block.label || "")}" placeholder="text / caption / label" />
      <input data-block-field="url" value="${escapeAttribute(block.url || block.src || block.id || "")}" placeholder="${block.type === "youtube" ? "youtube video id" : "url or media path"}" />
      <button class="catalog-button danger-button" type="button" data-delete-block="${index}">delete</button>
    </div>
  `).join("");
}

function getEditableBlocks(item) {
  if (!Array.isArray(item.blocks)) {
    item.blocks = (item.project?.body || []).map((text) => ({ type: "text", text }));
  }
  return item.blocks;
}

function handleAddBlock(event) {
  const item = getAdminItem(event.target);
  if (!item) return;
  getEditableBlocks(item).push({ type: "text", text: "New block" });
  markCmsDirty();
  renderAdminArchiveEditor();
}

function handleDeleteBlock(event) {
  const item = getAdminItem(event.target);
  if (!item) return;
  const index = Number(event.target.dataset.deleteBlock);
  item.blocks = getEditableBlocks(item).filter((_, blockIndex) => blockIndex !== index);
  markCmsDirty();
  renderAdminArchiveEditor();
}

function handleBlockChange(event) {
  const item = getAdminItem(event.target);
  if (!item) return;
  const row = event.target.closest("[data-block-index]");
  const block = getEditableBlocks(item)[Number(row.dataset.blockIndex)];
  if (!block) return;
  const field = event.target.dataset.blockField;
  if (field === "type") block.type = event.target.value;
  if (field === "text") {
    block.text = event.target.value;
    block.caption = event.target.value;
    block.label = event.target.value;
  }
  if (field === "url") {
    block.url = event.target.value;
    block.src = event.target.value;
    if (block.type === "youtube") block.id = event.target.value;
  }
  markCmsDirty();
}

function handleArchiveFlagChange(event) {
  const item = getAdminItem(event.target);
  if (!item) return;
  item[event.target.dataset.itemFlag] = event.target.checked;
  syncCollectionDesignations();
  markCmsDirty();
  render();
}

function handleArchiveItemChange(event) {
  const item = getAdminItem(event.target);
  if (!item) return;
  const field = event.target.dataset.itemField;
  if (field === "tags") {
    item.tags = splitLinesOrCommas(event.target.value);
  } else if (field === "links") {
    item.links = parseLinksFromEdit(event.target.value);
    item.project = item.project || { headline: item.title, body: [], links: [] };
    item.project.links = item.links.filter((link) => !link.action);
  } else if (field === "blocks") {
    item.blocks = parseBlocksFromEdit(event.target.value);
  } else if (field === "date") {
    item.date = event.target.value.trim();
    item.year = inferYear(item.date);
  } else if (field === "projectBody") {
    if (!item.project) item.project = { headline: item.title, body: [], links: [] };
    const text = event.target.value.trim();
    item.project.body = text ? text.split(/\n\n+/).map((s) => s.trim()).filter(Boolean) : [];
  } else {
    item[field] = event.target.value.trim();
    if (field === "title") {
      if (item.project) item.project.headline = item.title;
    }
  }
  markCmsDirty();
  render();
}

function handleArchiveUpload(event) {
  const item = getAdminItem(event.target);
  const file = event.target.files?.[0];
  if (!item || !file) return;
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    const kind = file.type.startsWith("video/") ? "video" : "image";
    item.media = [{ kind, src: reader.result, name: file.name }, ...(item.media || [])];
    item.image = kind === "image" ? reader.result : item.image;
    markCmsDirty();
    render();
  });
  reader.readAsDataURL(file);
}

function handleRemoveMedia(event) {
  const item = getAdminItem(event.target);
  if (!item) return;
  const index = Number(event.target.dataset.removeMedia);
  item.media = (item.media || []).filter((_, mediaIndex) => mediaIndex !== index);
  markCmsDirty();
  render();
}

function getAdminItem(target) {
  const id = target.closest("[data-item-id]")?.dataset.itemId;
  return state.data.items.find((item) => item.id === id);
}

function getAdminTrack(target) {
  const id = target.closest("[data-track-id]")?.dataset.trackId;
  return state.data.licensing.tracks.find((track) => track.id === id);
}

function renderAdminMediaBin(item) {
  const media = item.media || [];
  if (!media.length) return `<p class="empty-note">No uploaded media.</p>`;
  return media.map((entry, index) => `<button class="selected-track" type="button" data-remove-media="${index}">${escapeHtml(entry.name || entry.kind || "media")} ×</button>`).join("");
}

function formatLinksForEdit(links) {
  return links.filter((link) => !link.action).map((link) => `${link.label || "link"} | ${link.url || ""}`).join("\n");
}

function parseLinksFromEdit(value) {
  const links = [{ label: "open project", url: "#", action: "open-project" }];
  value.split("\n").map((line) => line.trim()).filter(Boolean).forEach((line) => {
    const [label, url] = line.split("|").map((part) => part.trim());
    if (url) links.push({ label: label || "link", url });
  });
  return links;
}

function formatBlocksForEdit(item) {
  const blocks = item.blocks?.length ? item.blocks : (item.project?.body || []).map((text) => ({ type: "text", text }));
  return blocks.map((block) => `${block.type || "text"} | ${block.text || block.caption || block.url || ""}`).join("\n");
}

function parseBlocksFromEdit(value) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const [typeRaw, contentRaw] = line.split("|");
    const type = (typeRaw || "text").trim().toLowerCase();
    const content = (contentRaw || "").trim();
    if (type === "instagram") return { type, url: content };
    if (type === "link" || type === "embed") return { type, label: content, url: content };
    if (type === "quote") return { type, text: content };
    return { type: "text", text: content || line };
  });
}

function splitLinesOrCommas(value) {
  return value.split(/[\n,]/).map((entry) => entry.trim()).filter(Boolean);
}

function inferYear(value) {
  const match = String(value || "").match(/\d{4}/);
  return match ? match[0] : value;
}

function getVisibleTracks() {
  const tracks = [...state.data.licensing.tracks];
  return tracks
    .filter((track) => track.source === state.catalogSource)
    .filter((track) => {
      if (state.catalogTag === "all") return true;
      return getTrackTags(track).includes(state.catalogTag);
    })
    .filter((track) => {
      const query = state.catalogSearch.trim().toLowerCase();
      if (!query) return true;
      return [track.title, track.artist, track.release, track.status, track.notes, ...getTrackTags(track)].join(" ").toLowerCase().includes(query);
    })
    .sort((a, b) => {
      if (state.catalogSort === "bpm") return Number(a.bpm || 0) - Number(b.bpm || 0);
      if (state.catalogSort === "title") return a.title.localeCompare(b.title);
      return String(b.releaseDate || "").localeCompare(String(a.releaseDate || ""));
    });
}

function renderCatalogButtons() {
  els.catalogSourceButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.source === state.catalogSource));
  });
  els.catalogSortButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.sort === state.catalogSort));
  });
}

function renderCatalogTags() {
  if (!els.catalogTags) return;
  const tags = ["all", ...new Set(state.data.licensing.tracks.flatMap(getTrackTags).sort((a, b) => a.localeCompare(b)))];
  els.catalogTags.replaceChildren(
    ...tags.map((tagName) => {
      const button = document.createElement("button");
      button.className = "tag-button";
      button.type = "button";
      button.textContent = tagName;
      button.setAttribute("aria-pressed", String(tagName === state.catalogTag));
      button.addEventListener("click", () => {
        state.catalogTag = tagName;
        renderCatalog();
      });
      return button;
    })
  );
}

function renderTracks(tracks) {
  if (!els.trackTable) return;
  els.trackTable.replaceChildren(
    ...tracks.map((track) => {
      const row = document.createElement("div");
      row.className = "track-row";
      row.role = "listitem";
      row.dataset.trackId = track.id;
      const isSelected = state.selectedTrackIds.has(track.id);
      const artwork = track.artwork || "assets/placeholder-license.svg";
      const releaseDate = formatReleaseDate(track.releaseDate);
      const tags = getTrackTags(track);
      const bpm = formatBpm(track.bpm);
      const isPreviewing = state.activePreviewTrackId === track.id;
      const previewUrl = getTrackPreviewUrl(track);
      row.classList.toggle("is-previewing", isPreviewing);
      row.innerHTML = `
        <div class="track-hero" style="--track-art: url('${escapeAttribute(artwork)}')">
          <img class="track-artwork" src="${escapeAttribute(artwork)}" alt="" loading="lazy" />
          <div class="track-main">
            <strong class="track-title">${escapeHtml(track.title)}</strong>
            <span class="track-release">${escapeHtml(track.release || track.source)}</span>
            ${bpm ? `<span class="track-bpm">${escapeHtml(bpm)}</span>` : ""}
          </div>
          ${releaseDate ? `<span class="track-date">${escapeHtml(releaseDate)}</span>` : ""}
          <button class="track-preview" type="button" ${previewUrl ? "" : "disabled"} aria-label="${escapeAttribute(`${isPreviewing ? "Pause" : "Play"} ${track.title}`)}" aria-pressed="${isPreviewing}">
            <span>${previewUrl ? (isPreviewing ? "Pause" : "Play") : "No preview"}</span>
          </button>
        </div>
        <div class="track-lower">
          ${tags.length ? `<div class="track-tags" aria-label="Track tags">${tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>` : ""}
          <div class="track-actions">
            <span class="track-status">${escapeHtml(track.status || "clearable")}</span>
            <button class="track-select" type="button" aria-pressed="${isSelected}">${isSelected ? "Requested" : "Request"}</button>
          </div>
        </div>
      `;
      row.querySelector(".track-select").addEventListener("click", () => {
        state.selectedTrackIds.clear();
        state.selectedTrackIds.add(track.id);
        renderCatalog();
        scrollToRequestForm();
      });
      row.querySelector(".track-preview").addEventListener("click", () => {
        toggleTrackPreview(track);
      });
      return row;
    })
  );
}

function getTrackPreviewUrl(track) {
  return track.previewUrl || track.preview_url || track.prev_url || "";
}

function stopTrackPreview() {
  if (state.activePreviewAudio) {
    state.activePreviewAudio.pause();
    state.activePreviewAudio.currentTime = 0;
    state.activePreviewAudio = null;
  }
  state.activePreviewTrackId = null;
}

function toggleTrackPreview(track) {
  const previewUrl = getTrackPreviewUrl(track);
  if (!previewUrl) return;
  if (state.activePreviewTrackId === track.id) {
    stopTrackPreview();
    renderCatalog();
    return;
  }
  stopTrackPreview();
  const audio = new Audio(previewUrl);
  state.activePreviewAudio = audio;
  state.activePreviewTrackId = track.id;
  audio.addEventListener("ended", () => {
    if (state.activePreviewAudio === audio) {
      state.activePreviewAudio = null;
      state.activePreviewTrackId = null;
      renderCatalog();
    }
  });
  audio.play().catch(() => {
    if (state.activePreviewAudio === audio) {
      state.activePreviewAudio = null;
      state.activePreviewTrackId = null;
      renderCatalog();
    }
  });
  renderCatalog();
}

function formatReleaseDate(value) {
  if (!value) return "";
  const [year, month, day] = String(value).split("-");
  if (!year || !month || !day) return String(value);
  return `${year}-${month}-${day}`;
}

function formatBpm(value) {
  if (value === null || value === undefined || value === "") return "";
  const bpm = Number(value);
  if (!Number.isFinite(bpm) || bpm <= 0) return "";
  return `${Number.isInteger(bpm) ? bpm : bpm.toFixed(2).replace(/\.?0+$/, "")} bpm`;
}

function renderSelectedTracks() {
  if (!els.selectedTracks) return;
  const selected = state.data.licensing.tracks.filter((track) => state.selectedTrackIds.has(track.id));
  if (els.requestPanel) els.requestPanel.hidden = selected.length === 0;
  els.selectedTracks.replaceChildren(
    ...(selected.length
      ? selected.map((track) => {
          const row = document.createElement("button");
          row.className = "selected-track";
          row.type = "button";
          row.textContent = [track.title, formatBpm(track.bpm)].filter(Boolean).join(" / ");
          row.addEventListener("click", () => {
            state.selectedTrackIds.delete(track.id);
            renderCatalog();
          });
          return row;
        })
      : [Object.assign(document.createElement("p"), { className: "empty-note", textContent: "No tracks selected." })])
  );
  updateRequestMail(selected);
}

function updateRequestMail(selectedTracks) {
  if (!els.requestForm || !els.requestMail) return;
  const formData = new FormData(els.requestForm);
  const selectedText = selectedTracks.map((track) => `- ${track.title}`).join("\n");
  const body = [
    `Name: ${formData.get("name") || ""}`,
    `Email: ${formData.get("email") || ""}`,
    `Usage: ${formData.get("usage") || ""}`,
    "",
    "Tracks:",
    selectedText || "-",
    "",
    `Notes: ${formData.get("notes") || ""}`
  ].join("\n");
  els.requestMail.href = `mailto:hello@wev.world?subject=Music%20licensing%20inquiry&body=${encodeURIComponent(body)}`;
}

function scrollToRequestForm() {
  window.requestAnimationFrame(() => {
    const panel = document.querySelector(".request-panel");
    if (!panel) return;
    const top = panel.getBoundingClientRect().top + window.scrollY - 88;
    window.scrollTo({ top, behavior: "instant" });
  });
}

function renderAdminEditor() {
  if (!els.adminEditor) return;
  if (!state.adminUnlocked) {
    els.adminEditor.replaceChildren();
    return;
  }
  renderAdminTrackPicker();
  const track = state.data.licensing.tracks.find((entry) => entry.id === state.adminTrackId) || state.data.licensing.tracks[0];
  if (!track) {
    els.adminEditor.replaceChildren();
    return;
  }
  state.adminTrackId = track.id;
  const row = document.createElement("article");
  row.className = "admin-track";
  row.dataset.trackId = track.id;
  row.innerHTML = `
    <strong>${escapeHtml(track.title || "Untitled track")}</strong>
    <label><span>title</span><input data-field="title" value="${escapeAttribute(track.title || "")}" /></label>
    <label><span>artist</span><input data-field="artist" value="${escapeAttribute(track.artist || "")}" /></label>
    <label><span>release</span><input data-field="release" value="${escapeAttribute(track.release || "")}" /></label>
    <label><span>release date</span><input data-field="releaseDate" value="${escapeAttribute(track.releaseDate || "")}" /></label>
    <label><span>bpm</span><input data-field="bpm" value="${escapeAttribute(track.bpm || "")}" inputmode="numeric" /></label>
    <label><span>source</span><select data-field="source"><option>published</option><option>unreleased</option></select></label>
    <label><span>status</span><input data-field="status" value="${escapeAttribute(track.status || "")}" /></label>
    <label class="wide"><span>tags</span><input data-field="tags" value="${escapeAttribute(getTrackTags(track).join(", "))}" /></label>
    <label class="wide"><span>preview audio url</span><input data-field="previewUrl" value="${escapeAttribute(getTrackPreviewUrl(track))}" /></label>
    <label class="wide"><span>spotify url</span><input data-field="spotifyUrl" value="${escapeAttribute(track.spotifyUrl || "")}" /></label>
    <label class="wide"><span>artwork url</span><input data-field="artwork" value="${escapeAttribute(track.artwork || "")}" /></label>
    <label class="wide"><span>notes</span><textarea data-field="notes" rows="3">${escapeHtml(track.notes || "")}</textarea></label>
  `;
  row.querySelector("select").value = track.source || "published";
  row.querySelectorAll("input, select, textarea").forEach((input) => {
    input.addEventListener("change", handleAdminChange);
  });
  els.adminEditor.replaceChildren(row);
}

function handleAdminChange(event) {
  const track = getAdminTrack(event.target);
  if (!track) return;
  const { field } = event.target.dataset;
  if (field === "bpm") {
    track.bpm = event.target.value ? Number(event.target.value) : null;
  } else if (field === "tags") {
    track.tags = splitLinesOrCommas(event.target.value);
  } else {
    track[field] = event.target.value.trim();
  }
  markCmsDirty();
  renderCatalog();
}

function bindCatalogControls() {
  if (bindCatalogControls.bound) return;
  bindCatalogControls.bound = true;

  els.catalogSourceButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.catalogSource = button.dataset.source;
      renderCatalog();
    });
  });
  els.catalogSortButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.catalogSort = button.dataset.sort;
      renderCatalog();
    });
  });
  els.catalogSearch?.addEventListener("input", () => {
    state.catalogSearch = els.catalogSearch.value;
    renderCatalog();
  });
  els.requestForm?.addEventListener("input", () => {
    renderSelectedTracks();
  });
  els.adminLogin?.addEventListener("submit", (event) => {
    event.preventDefault();
    const password = new FormData(els.adminLogin).get("password");
    if (password === "wevarchive") {
      state.adminUnlocked = true;
      sessionStorage.setItem("wevCmsUnlocked", "true");
      render();
      return;
    }
    if (els.adminLoginError) els.adminLoginError.hidden = false;
  });
  els.adminItemSelect?.addEventListener("change", () => {
    state.adminItemId = els.adminItemSelect.value;
    renderAdminArchiveEditor();
  });
  els.adminTrackSelect?.addEventListener("change", () => {
    state.adminTrackId = els.adminTrackSelect.value;
    renderAdminEditor();
  });
  els.adminActions.forEach((button) => {
    button.addEventListener("click", () => {
      handleAdminAction(button.dataset.adminAction);
    });
  });
}

async function publishToGitHub() {
  const REPO = "worldwidewevbot/wev-archive-site";
  const FILE = "data/archive.json";
  const API = `https://api.github.com/repos/${REPO}/contents/${FILE}`;

  let token = localStorage.getItem("wevGithubToken");
  if (!token) {
    token = prompt(
      "Enter a GitHub Personal Access Token with repo write access.\n" +
      "It will be saved in your browser only (never sent anywhere except GitHub).\n\n" +
      "Create one at: github.com/settings/tokens/new — select 'repo' scope."
    );
    if (!token) { setSaveStatus("Publish cancelled."); return; }
    localStorage.setItem("wevGithubToken", token.trim());
    token = token.trim();
  }

  setSaveStatus("Publishing…");
  try {
    // Get current file SHA (required by GitHub API for updates)
    const meta = await fetch(API, {
      headers: { Authorization: `token ${token}`, Accept: "application/vnd.github+json" },
    }).then((r) => r.json());

    if (meta.message === "Bad credentials") {
      localStorage.removeItem("wevGithubToken");
      setSaveStatus("Bad token — removed. Click publish again to re-enter.");
      return;
    }

    if (!meta.content) throw new Error(meta.message || "Could not check the published archive.");
    const remote = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(meta.content.replace(/\s/g, "")), c => c.charCodeAt(0))));
    if (JSON.stringify(remote) !== state.publishedSnapshot) {
      saveArchiveDraft();
      setSaveStatus("The published site changed since this editor opened. Your draft is saved. Download it before reloading; publishing was stopped to protect newer changes.");
      return;
    }
    const content = btoa(unescape(encodeURIComponent(JSON.stringify(state.data, null, 2) + "\n")));
    const res = await fetch(API, {
      method: "PUT",
      headers: {
        Authorization: `token ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: "cms: publish archive update",
        content,
        sha: meta.sha,
      }),
    }).then((r) => r.json());

    if (res.content) {
      localStorage.removeItem("wevArchiveDraft");
      state.publishedSnapshot = JSON.stringify(state.data);
      setSaveStatus("Published to GitHub Pages. Live in ~30s.");
    } else {
      setSaveStatus("GitHub error: " + (res.message || JSON.stringify(res)));
    }
  } catch (err) {
    setSaveStatus("Publish failed: " + err.message);
  }
}

function handleAdminAction(action) {
  if (action === "publish") {
    publishToGitHub();
    return;
  }
  if (action === "clear-token") {
    localStorage.removeItem("wevGithubToken");
    setSaveStatus("GitHub token cleared.");
    return;
  }
  if (action === "restore-draft") {
    applyArchiveDraft();
  } else if (action === "download-draft") {
    downloadSavedDraft();
  } else if (action === "save") {
    saveArchiveDraft();
    render();
    setSaveStatus("Draft saved and site updated.");
  } else if (action === "export") {
    els.adminExport.value = JSON.stringify(state.data, null, 2);
    setSaveStatus("Export ready.");
  } else if (action === "download") {
    downloadArchiveJson();
    setSaveStatus("Downloaded archive JSON.");
  } else if (action === "reset") {
    localStorage.removeItem("wevArchiveDraft");
    location.reload();
  } else if (action === "new-post") {
    createArchiveItem();
  } else if (action === "delete-post") {
    deleteArchiveItem();
  } else if (action === "new-track") {
    createLicensingTrack();
  } else if (action === "delete-track") {
    deleteLicensingTrack();
  }
}

// Browser drafts are opt-in previews, never the source of the public archive.
function applyArchiveDraft() {
  const raw = localStorage.getItem("wevArchiveDraft");
  if (!raw) { setSaveStatus("No saved draft."); return; }
  try {
    const draft = JSON.parse(raw);
    if (draft.version !== 1 || draft.base !== state.publishedSnapshot) {
      setSaveStatus("This draft predates the published site. It was kept for download, but cannot replace newer changes. Download it to recover edits, then edit the current site.");
      return;
    }
    if (!Array.isArray(draft.data?.items) || !draft.data?.licensing) throw new Error("Invalid draft");
    state.data = draft.data;
    render();
    setSaveStatus("Saved draft restored for preview in this tab. Reload to view the published site.");
  } catch {
    setSaveStatus("Saved draft could not be restored. It is still available for download.");
  }
}

function saveArchiveDraft() {
  // Preserve the pre-migration draft before the first new autosave.
  const previous = localStorage.getItem("wevArchiveDraft");
  if (previous) {
    try {
      const draft = JSON.parse(previous);
      if (draft.version !== 1 || draft.base !== state.publishedSnapshot) localStorage.setItem("wevArchiveDraftRecovery", previous);
    } catch { localStorage.setItem("wevArchiveDraftRecovery", previous); }
  }
  localStorage.setItem("wevArchiveDraft", JSON.stringify({ version: 1, base: state.publishedSnapshot, data: state.data }));
}

function downloadSavedDraft() {
  const raw = localStorage.getItem("wevArchiveDraftRecovery") || localStorage.getItem("wevArchiveDraft");
  if (!raw) { setSaveStatus("No saved draft to download."); return; }
  const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "wev-saved-draft-recovery.json";
  link.click();
  URL.revokeObjectURL(url);
  setSaveStatus("Saved draft downloaded; published site unchanged.");
}

function markCmsDirty() {
  saveArchiveDraft();
  setSaveStatus("Draft autosaved.");
}

function setSaveStatus(message) {
  if (els.adminSaveStatus) els.adminSaveStatus.textContent = message;
}

function createArchiveItem() {
  const id = createId("new-post");
  const item = {
    id,
    type: "projects",
    year: new Date().getFullYear().toString(),
    date: new Date().toISOString().slice(0, 10),
    title: "New post",
    dek: "Draft archive entry.",
    description: "",
    image: "assets/placeholder-release.svg",
    links: [{ label: "open project", url: "#", action: "open-project" }],
    tags: ["draft"],
    showInArchive: true,
    isSelectedWork: false,
    showInWorks: false,
    blocks: [{ type: "text", text: "New block" }],
    project: { headline: "New post", body: ["New block"], links: [] }
  };
  state.data.items.unshift(item);
  state.adminItemId = id;
  markCmsDirty();
  render();
}

function deleteArchiveItem() {
  if (!state.adminItemId) return;
  const current = state.data.items.find((item) => item.id === state.adminItemId);
  if (!current) return;
  const confirmed = window.confirm(`Delete "${current.title}"?`);
  if (!confirmed) return;
  state.data.items = state.data.items.filter((item) => item.id !== state.adminItemId);
  state.adminItemId = [...state.data.items].sort(sortByMostRecent)[0]?.id || null;
  syncCollectionDesignations();
  markCmsDirty();
  render();
}

function createLicensingTrack() {
  const id = createId("new-track");
  const track = {
    id,
    source: "published",
    artist: "wev",
    release: "",
    releaseDate: new Date().toISOString().slice(0, 10),
    title: "New track",
    duration: "",
    bpm: null,
    tags: ["draft"],
    moods: [],
    uses: [],
    status: "clearable",
    notes: "",
    previewUrl: "",
    spotifyUrl: "",
    artwork: "assets/placeholder-license.svg"
  };
  state.data.licensing.tracks.unshift(track);
  state.adminTrackId = id;
  markCmsDirty();
  render();
}

function deleteLicensingTrack() {
  if (!state.adminTrackId) return;
  const current = state.data.licensing.tracks.find((track) => track.id === state.adminTrackId);
  if (!current) return;
  const confirmed = window.confirm(`Delete "${current.title}" from licensing catalog?`);
  if (!confirmed) return;
  state.data.licensing.tracks = state.data.licensing.tracks.filter((track) => track.id !== state.adminTrackId);
  state.adminTrackId = [...state.data.licensing.tracks].sort(sortTracksForAdmin)[0]?.id || null;
  markCmsDirty();
  render();
}

function downloadArchiveJson() {
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "archive.json";
  link.click();
  URL.revokeObjectURL(url);
}

function createId(prefix) {
  return `${prefix}-${Date.now().toString(36)}`;
}

function getTrackTags(track) {
  const tags = track.tags && track.tags.length ? track.tags : [...(track.moods || []), ...(track.uses || [])];
  return [...new Set(tags.filter(Boolean))];
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

function setText(element, value) {
  if (element) element.textContent = value;
}

loadArchive().catch((error) => {
  document.body.innerHTML = `<main class="shell"><p class="description">${escapeHtml(error.message)}</p></main>`;
});

window.addEventListener("hashchange", renderPage);

function renderPage() {
  const requested =
    window.location.hash === "#archive"
      ? "archive"
      : window.location.hash === "#licensing"
        ? "licensing"
        : window.location.hash === "#cms" || window.location.hash === "#admin"
          ? "admin"
          : window.location.hash === "#contact"
            ? "contact"
            : "selected";
  state.page = requested;
  document.querySelectorAll(".page-view").forEach((page) => {
    page.classList.toggle("is-active", page.dataset.page === state.page);
  });
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.openProjectId) {
    closeProject();
  }
});
