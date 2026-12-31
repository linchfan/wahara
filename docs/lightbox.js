(() => {
  const items = Array.from(document.querySelectorAll(".dan-result"), (card) => {
    const link = card.querySelector(":scope > a[href]");
    const img = link?.querySelector("img");
    if (!link || !img) return null;
    const title = card.querySelector("h3")?.textContent.trim() ?? "";
    const score = card.querySelector(".dan-score")?.textContent.trim() ?? "";
    const metaNode = card.querySelector(".dan-meta")?.cloneNode(true);
    metaNode?.querySelectorAll(".dan-video").forEach((node) => node.remove());
    const meta = (metaNode?.textContent ?? "")
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .join(" · ");
    return {
      link,
      src: link.getAttribute("href"),
      alt: img.alt || title,
      title,
      score,
      meta,
    };
  }).filter(Boolean);

  if (items.length === 0) return;

  const dialog = document.createElement("dialog");
  dialog.className = "lightbox";
  dialog.setAttribute("aria-label", "成績原圖預覽");
  dialog.innerHTML = `
    <div class="lightbox-frame">
      <div class="lightbox-bar">
        <div class="lightbox-heading">
          <strong class="lightbox-title" lang="ja"></strong>
          <span class="lightbox-score"></span>
        </div>
        <div class="lightbox-actions">
          <span class="lightbox-counter" aria-live="polite"></span>
          <a class="lightbox-raw" target="_blank" rel="noopener noreferrer">開啟原圖</a>
          <button class="lightbox-close" type="button" aria-label="關閉預覽">✕</button>
        </div>
      </div>
      <div class="lightbox-stage">
        <button class="lightbox-nav lightbox-prev" type="button" aria-label="上一首">‹</button>
        <figure class="lightbox-figure">
          <img class="lightbox-img" alt="">
          <figcaption class="lightbox-meta"></figcaption>
        </figure>
        <button class="lightbox-nav lightbox-next" type="button" aria-label="下一首">›</button>
      </div>
    </div>
  `;
  document.body.append(dialog);

  const titleEl = dialog.querySelector(".lightbox-title");
  const scoreEl = dialog.querySelector(".lightbox-score");
  const counterEl = dialog.querySelector(".lightbox-counter");
  const rawEl = dialog.querySelector(".lightbox-raw");
  const imgEl = dialog.querySelector(".lightbox-img");
  const metaEl = dialog.querySelector(".lightbox-meta");
  const closeBtn = dialog.querySelector(".lightbox-close");
  const prevBtn = dialog.querySelector(".lightbox-prev");
  const nextBtn = dialog.querySelector(".lightbox-next");

  let currentIndex = 0;
  let lastTrigger = null;

  function render(index) {
    currentIndex = (index + items.length) % items.length;
    const item = items[currentIndex];
    titleEl.textContent = item.title;
    scoreEl.textContent = item.score;
    counterEl.textContent = `${currentIndex + 1} / ${items.length}`;
    rawEl.href = item.src;
    imgEl.src = item.src;
    imgEl.alt = item.alt;
    metaEl.textContent = item.meta;
  }

  function openAt(index, trigger) {
    lastTrigger = trigger;
    render(index);
    if (!dialog.open) {
      dialog.showModal();
    }
    closeBtn.focus();
  }

  items.forEach((item, index) => {
    item.link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }
      event.preventDefault();
      openAt(index, item.link);
    });
  });

  closeBtn.addEventListener("click", () => dialog.close());
  prevBtn.addEventListener("click", () => render(currentIndex - 1));
  nextBtn.addEventListener("click", () => render(currentIndex + 1));

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      render(currentIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      render(currentIndex + 1);
    }
  });

  dialog.addEventListener("close", () => {
    if (lastTrigger) {
      lastTrigger.focus();
      lastTrigger = null;
    }
  });
})();
