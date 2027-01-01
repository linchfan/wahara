const DATA_BASE = "./data/";

function parseCsv(text) {
  const input = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
  if (nonEmpty.length === 0) {
    return [];
  }

  const headers = nonEmpty[0].map((h) => h.trim().toLowerCase());
  const idx = {
    title: headers.indexOf("title"),
    speed: headers.indexOf("speed"),
    date: headers.indexOf("date"),
    note: headers.indexOf("note"),
    video: headers.indexOf("video"),
    retake: headers.indexOf("retake"),
  };

  if (idx.title === -1) {
    return [];
  }

  const records = [];
  for (let i = 1; i < nonEmpty.length; i++) {
    const cells = nonEmpty[i];
    const title = (cells[idx.title] ?? "").trim();
    if (!title) {
      continue;
    }
    const rawVideo = idx.video === -1 ? "" : (cells[idx.video] ?? "").trim();
    const rawRetake = idx.retake === -1 ? "" : (cells[idx.retake] ?? "").trim().toLowerCase();
    records.push({
      title,
      speed: idx.speed === -1 ? "" : (cells[idx.speed] ?? "").trim(),
      date: idx.date === -1 ? "" : (cells[idx.date] ?? "").trim(),
      note: idx.note === -1 ? "" : (cells[idx.note] ?? "").trim(),
      video: /^https?:\/\//i.test(rawVideo) ? rawVideo : "",
      retake: ["1", "true", "yes", "y", "補拍"].includes(rawRetake),
    });
  }

  return records;
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${url}`);
  }
  return response.json();
}

async function fetchCsv(relPath) {
  const response = await fetch(`${DATA_BASE}${relPath}`, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${relPath}`);
  }
  return parseCsv(await response.text());
}

function normalize(value) {
  return value.normalize("NFKC").toLowerCase()
    .replace(/\s+\((?=(?:[表裏]|開幕普通)譜面[)/])/g, "(")
    .replace(/\bhs\s*×\s*/g, "hs×")
    .trim();
}

function formatDate(raw) {
  const match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (!match) {
    return { datetime: "", display: raw };
  }
  const [, yyyy, m, d] = match;
  const mm = m.padStart(2, "0");
  const dd = d.padStart(2, "0");
  return {
    datetime: `${yyyy}-${mm}-${dd}`,
    display: `${yyyy}/${mm}/${dd}`,
  };
}

function renderSongItem(song, number) {
  const li = document.createElement("li");
  if (number !== null) {
    li.value = number;
  }

  const titleSpan = document.createElement("span");
  titleSpan.lang = "ja";
  titleSpan.append(song.title);

  if (song.speed) {
    titleSpan.append(" ");
    const speedSpan = document.createElement("span");
    speedSpan.className = "song-speed";
    speedSpan.textContent = `[HS × ${song.speed}]`;
    titleSpan.append(speedSpan);
  }

  li.append(titleSpan);

  if (song.video) {
    const videoWrap = document.createElement("span");
    videoWrap.className = "song-video";

    const link = document.createElement("a");
    link.className = "video-btn";
    link.href = song.video;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", `觀看 ${song.title} 影片${song.retake ? "（補拍）" : ""}`);

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 12 12");
    svg.setAttribute("aria-hidden", "true");
    const poly = document.createElementNS(svgNS, "polygon");
    poly.setAttribute("points", "2,1 11,6 2,11");
    svg.append(poly);

    link.append(svg, "影片");
    videoWrap.append(link);

    if (song.retake) {
      const retakeSpan = document.createElement("span");
      retakeSpan.className = "video-retake";
      retakeSpan.textContent = "(補拍)";
      videoWrap.append(retakeSpan);
    }

    li.append(videoWrap);
  }

  if (song.date || song.note) {
    const small = document.createElement("small");
    if (song.date) {
      const formatted = formatDate(song.date);
      if (formatted.datetime) {
        const time = document.createElement("time");
        time.dateTime = formatted.datetime;
        time.textContent = formatted.display;
        small.append(time);
      } else {
        small.append(formatted.display);
      }
    }
    if (song.date && song.note) {
      small.append(" · ");
    }
    if (song.note) {
      small.append(song.note);
    }
    li.append(small);
  }

  return li;
}

async function initRecordsPage(container) {
  const filters = document.querySelector("#record-filters");
  const search = document.querySelector("#record-search");
  const yearSelect = document.querySelector("#record-year");
  const status = document.querySelector("#record-status");

  status.textContent = "載入紀錄中…";

  try {
    const manifest = await fetchJson(`${DATA_BASE}manifest.json`);

    const loadedCategories = await Promise.all(
      manifest.categories.map(async (category) => {
        const loadedGroups = await Promise.all(
          category.groups.map(async (group) => ({
            ...group,
            songs: await fetchCsv(group.file),
          })),
        );

        const numberedGroups = loadedGroups
          .filter((group) => group.numbered !== false)
          .sort((a, b) => Number(a.year) - Number(b.year));

        let cursor = 1;
        for (const group of numberedGroups) {
          group.start = cursor;
          cursor += group.songs.length;
        }

        return { ...category, groups: loadedGroups };
      }),
    );

    const years = Array.from(
      new Set(
        loadedCategories.flatMap((category) =>
          category.groups.map((group) => String(group.year)),
        ),
      ),
    ).sort((a, b) => Number(b) - Number(a));

    for (const y of years) {
      const option = document.createElement("option");
      option.value = y;
      option.textContent = y;
      yearSelect.append(option);
    }

    const fragment = document.createDocumentFragment();
    const groups = [];
    const categories = [];

    for (const category of loadedCategories) {
      const section = document.createElement("section");
      section.className = "record-category";
      section.setAttribute("aria-labelledby", `${category.id}-title`);

      const heading = document.createElement("h2");
      heading.id = `${category.id}-title`;
      heading.append(category.title);
      if (category.subtitle) {
        heading.append(" ");
        const sub = document.createElement("span");
        if (category.subtitleLang) {
          sub.lang = category.subtitleLang;
        }
        sub.textContent = category.subtitle;
        heading.append(sub);
      }
      section.append(heading);

      for (const group of category.groups) {
        const details = document.createElement("details");
        details.className = "record-group";
        details.dataset.year = String(group.year);
        if (group.open) {
          details.open = true;
        }

        const summary = document.createElement("summary");
        const labelSpan = document.createElement("span");
        if (group.labelLang) {
          labelSpan.lang = group.labelLang;
        }
        labelSpan.textContent = group.label || String(group.year);

        const countSpan = document.createElement("span");
        countSpan.className = "group-count";
        countSpan.textContent = `${group.songs.length} 譜面`;

        summary.append(labelSpan, countSpan);
        details.append(summary);

        if (group.eventDates) {
          const datesP = document.createElement("p");
          datesP.className = "event-dates";
          datesP.textContent = group.eventDates;
          details.append(datesP);
        }

        const isNumbered = group.numbered !== false;
        const list = document.createElement(isNumbered ? "ol" : "ul");
        list.className = "song-list";
        if (isNumbered) {
          list.start = group.start;
        }

        const songEntries = [];
        group.songs.forEach((song, index) => {
          const li = renderSongItem(song, isNumbered ? group.start + index : null);
          list.append(li);
          songEntries.push({
            element: li,
            text: normalize(li.textContent),
          });
        });

        details.append(list);
        section.append(details);

        groups.push({
          element: details,
          count: countSpan,
          songs: songEntries,
          wasOpen: details.open,
        });
      }

      fragment.append(section);
      categories.push(section);
    }

    container.replaceChildren(fragment);

    let wasFiltering = false;
    function updateRecords() {
      const query = normalize(search.value);
      const selectedYear = yearSelect.value;
      const filtering = Boolean(query || selectedYear);
      let total = 0;

      for (const group of groups) {
        if (filtering && !wasFiltering) {
          group.wasOpen = group.element.open;
        }

        const yearMatches = !selectedYear || group.element.dataset.year === selectedYear;
        let visible = 0;
        for (const song of group.songs) {
          const matches = yearMatches && song.text.includes(query);
          song.element.hidden = !matches;
          visible += Number(matches);
        }

        group.element.hidden = visible === 0;
        group.count.textContent = `${visible} 譜面`;
        if (filtering) {
          group.element.open = visible > 0;
        } else if (wasFiltering) {
          group.element.open = group.wasOpen;
        }
        total += visible;
      }

      for (const category of categories) {
        category.hidden = !category.querySelector(".record-group:not([hidden])");
      }

      status.textContent = total === 0 ? "找不到符合條件的譜面。" : `共 ${total} 筆譜面紀錄`;
      wasFiltering = filtering;
    }

    search.addEventListener("input", updateRecords);
    yearSelect.addEventListener("change", updateRecords);
    updateRecords();
    filters.hidden = false;
  } catch (error) {
    console.error("Failed to load records:", error);
    status.textContent = "無法讀取紀錄資料（若為本機預覽，請透過本地伺服器開啟，例如 python3 -m http.server 8000 -d docs）。";
  }
}

async function initHomeStats() {
  const countEl = document.querySelector("[data-fc-count]");
  const yearsEl = document.querySelector("[data-fc-years]");
  if (!countEl && !yearsEl) {
    return;
  }

  try {
    const manifest = await fetchJson(`${DATA_BASE}manifest.json`);
    const fc = manifest.categories.find((category) => category.id === "fc");
    if (!fc || fc.groups.length === 0) {
      return;
    }

    const songLists = await Promise.all(fc.groups.map((group) => fetchCsv(group.file)));
    const total = songLists.reduce((sum, list) => sum + list.length, 0);
    if (countEl) {
      countEl.textContent = String(total);
    }

    if (yearsEl) {
      const years = fc.groups.map((group) => Number(group.year)).filter(Number.isFinite);
      if (years.length > 0) {
        const minYear = Math.min(...years);
        const maxYear = Math.max(...years);
        yearsEl.textContent = minYear === maxYear ? String(minYear) : `${minYear}–${maxYear}`;
      }
    }
  } catch (error) {
    console.error("Failed to sync FC stats:", error);
  }
}

const recordContainer = document.querySelector("#record-categories");
if (recordContainer) {
  initRecordsPage(recordContainer);
} else {
  initHomeStats();
}
