const filters = document.querySelector("#record-filters");
const search = document.querySelector("#record-search");
const year = document.querySelector("#record-year");
const status = document.querySelector("#record-status");
const groups = Array.from(document.querySelectorAll(".record-group"), (element) => ({
  element,
  count: element.querySelector(".group-count"),
  songs: Array.from(element.querySelectorAll(".song-list > li"), (element) => ({
    element,
    text: normalize(element.textContent),
  })),
  wasOpen: element.open,
}));
const categories = document.querySelectorAll(".record-category");
let wasFiltering = false;

function normalize(value) {
  return value.normalize("NFKC").toLowerCase()
    .replace(/\s+\((?=(?:[表裏]|開幕普通)譜面[)/])/g, "(")
    .replace(/\bhs\s*×\s*/g, "hs×")
    .trim();
}

function updateRecords() {
  const query = normalize(search.value);
  const selectedYear = year.value;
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
year.addEventListener("change", updateRecords);
updateRecords();
filters.hidden = false;
