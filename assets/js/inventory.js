/* ==========================================================================
   Aarogya Medicos by Zamify — Medicine Inventory, Search, Filter & CSV Engine
   ========================================================================== */
(function (global) {
  "use strict";

  var App = global.PharmacyApp;
  var Lang = global.PharmacyLang;

  var state = {
    config: null,
    metadata: {},
    items: [],
    filtered: [],
    usedFallback: false,
    search: "",
    category: "all",
    availability: "all",
    rxFilter: "all",
    sort: "default",
    filterGroup: "",
    page: 1,
    pageSize: 8,
    isFullPage: false
  };

  var CATEGORY_GROUPS = {
    general: ["Fever & Pain Relief", "General Medicines", "Digestive Care", "Oral Rehydration"],
    personal: ["Personal Care", "Skin Care"]
  };

  // Safe RFC-4180 CSV parser (handles quoted commas, quotes, CRLF/LF)
  function parseCsv(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    var i = 0;

    while (i < text.length) {
      var ch = text.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < text.length && text.charAt(i + 1) === '"') {
            field += '"';
            i += 2;
            continue;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field.trim());
          field = "";
        } else if (ch === "\r" || ch === "\n") {
          if (ch === "\r" && i + 1 < text.length && text.charAt(i + 1) === "\n") {
            i++;
          }
          row.push(field.trim());
          if (row.length > 1 || row[0] !== "") {
            rows.push(row);
          }
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
      i++;
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field.trim());
      if (row.length > 1 || row[0] !== "") {
        rows.push(row);
      }
    }
    return rows;
  }

  function normalizeCsvRows(csvText, config) {
    var rows = parseCsv(csvText);
    if (rows.length < 2) throw new Error("CSV contains no data rows");

    var headers = rows[0].map(function (h) {
      return h.toLowerCase().replace(/[^a-z0-9]/g, "");
    });

    function colVal(r, keys) {
      for (var k = 0; k < keys.length; k++) {
        var idx = headers.indexOf(keys[k]);
        if (idx !== -1 && r[idx] !== undefined) return r[idx];
      }
      return "";
    }

    var medicines = [];
    var lastUpdated = (config && config.inventory && config.inventory.lastConfirmedUpdate) || "";

    for (var i = 1; i < rows.length; i++) {
      var r = rows[i];
      var name = colVal(r, ["medicinename", "name", "productname"]);
      if (!name) continue;
      var rowUpdated = colVal(r, ["lastupdated", "updateddate", "stockdate"]);
      if (rowUpdated && !lastUpdated) lastUpdated = rowUpdated;
      var rxRaw = colVal(r, ["requiresprescription", "rx", "prescription"]).toLowerCase();

      medicines.push({
        id: colVal(r, ["id", "code"]) || "CSV-" + i,
        name: name,
        brandName: colVal(r, ["brandname", "brand"]) || name,
        genericName: colVal(r, ["genericname", "generic", "composition"]) || "—",
        manufacturer: colVal(r, ["manufacturer", "company"]) || "—",
        strength: colVal(r, ["strength", "dose", "pack"]) || "—",
        dosageForm: colVal(r, ["dosageform", "form"]) || "",
        packSize: colVal(r, ["packsize", "pack"]) || "—",
        category: colVal(r, ["category"]) || "General Medicines",
        requiresPrescription: rxRaw === "true" || rxRaw === "yes" || rxRaw === "rx" || rxRaw === "1",
        availability: normalizeStatus(colVal(r, ["availability", "status"]) || "Available"),
        ptr: colVal(r, ["ptr"]) || "",
        ptc: colVal(r, ["ptc", "mrp"]) || ""
      });
    }

    if (medicines.length === 0) throw new Error("No valid medicine records in CSV");

    return {
      metadata: {
        lastConfirmedDate: lastUpdated,
        inventorySource: "Google Sheets Published CSV",
        isDemoData: Boolean(config && config.demoMode)
      },
      medicines: medicines
    };
  }

  function normalizeStatus(statusStr) {
    var s = String(statusStr || "").trim().toLowerCase();
    if (s.indexOf("out") !== -1 || s === "unavailable" || s === "0") return "Out of Stock";
    if (s.indexOf("limit") !== -1 || s.indexOf("low") !== -1) return "Limited Stock";
    return "Available";
  }

  function loadInventoryData(config) {
    var inv = (config && config.inventory) || {};
    var useSheets = inv.source === "google_sheets" && Boolean(App.safeUrl(inv.googleSheetsCsvUrl));

    function fetchLocal() {
      var localPath = inv.localJsonPath || "data/medicines.json";
      return fetch(localPath, { cache: "no-cache" }).then(function (res) {
        if (!res.ok) throw new Error("Local JSON HTTP " + res.status);
        return res.json();
      });
    }

    if (useSheets) {
      return fetch(inv.googleSheetsCsvUrl, { cache: "no-cache" })
        .then(function (res) {
          if (!res.ok) throw new Error("Google Sheets CSV HTTP " + res.status);
          return res.text();
        })
        .then(function (csvText) {
          state.usedFallback = false;
          return normalizeCsvRows(csvText, config);
        })
        .catch(function (err) {
          console.warn("Google Sheets inventory failed; falling back to local JSON:", err);
          state.usedFallback = true;
          return fetchLocal();
        });
    }

    state.usedFallback = false;
    return fetchLocal();
  }

  function computeStaleness(dateStr, staleDays) {
    if (!dateStr) return { isStale: false, ageDays: null };
    var confirmed = new Date(dateStr + "T00:00:00");
    if (isNaN(confirmed.getTime())) return { isStale: false, ageDays: null };
    var now = new Date();
    var todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diffDays = Math.floor((todayMidnight - confirmed) / (1000 * 60 * 60 * 24));
    return {
      isStale: diffDays > (staleDays || 7),
      ageDays: diffDays
    };
  }

  function populateCategoryOptions() {
    var select = document.getElementById("inv-category");
    if (!select) return;
    var dict = Lang.getDictionary();
    var invText = dict.inventory || {};

    var seen = {};
    var categories = [];
    for (var i = 0; i < state.items.length; i++) {
      var cat = state.items[i].category;
      if (cat && !seen[cat]) {
        seen[cat] = true;
        categories.push(cat);
      }
    }
    categories.sort();

    var currentValue = state.category;
    var html = '<option value="all">' + App.escapeHtml(invText.allCategories || "All Categories") + "</option>";
    for (var j = 0; j < categories.length; j++) {
      html += '<option value="' + App.escapeHtml(categories[j]) + '">' + App.escapeHtml(categories[j]) + "</option>";
    }
    select.innerHTML = html;
    select.value = seen[currentValue] ? currentValue : "all";
  }

  function getStatusMeta(status, invText) {
    if (status === "Out of Stock") {
      return {
        cls: "status-badge--out",
        icon: "x",
        label: invText.statusOut || "Out of Stock"
      };
    }
    if (status === "Limited Stock") {
      return {
        cls: "status-badge--limited",
        icon: "triangle-exclamation-point",
        label: invText.statusLimited || "Limited Stock"
      };
    }
    return {
      cls: "status-badge--available",
      icon: "circle-check",
      label: invText.statusAvailable || "Available"
    };
  }

  function applyFilterAndSort() {
    var query = state.search.trim().toLowerCase();
    var cat = state.category;
    var avail = state.availability;
    var rx = state.rxFilter;
    var groupCats = state.filterGroup ? CATEGORY_GROUPS[state.filterGroup] : null;

    var results = state.items.filter(function (item) {
      if (query) {
        var hay = (
          item.name + " " +
          (item.brandName || "") + " " +
          item.genericName + " " +
          (item.manufacturer || "") + " " +
          item.category
        ).toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      if (groupCats && groupCats.indexOf(item.category) === -1) {
        return false;
      }
      if (cat !== "all" && item.category !== cat) {
        return false;
      }
      if (avail !== "all" && item.availability !== avail) {
        return false;
      }
      if (rx === "rx" && !item.requiresPrescription) {
        return false;
      }
      if (rx === "otc" && item.requiresPrescription) {
        return false;
      }
      return true;
    });

    if (state.sort === "az") {
      results.sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
    } else if (state.sort === "za") {
      results.sort(function (a, b) {
        return b.name.localeCompare(a.name);
      });
    }

    state.filtered = results;
  }

  function renderMetaAndAlerts() {
    var dict = Lang.getDictionary();
    var invText = dict.inventory || {};
    var lang = Lang.getLanguage();
    var isDemo = Boolean(state.config && state.config.demoMode);

    var totalEl = document.getElementById("stat-total-medicines");
    var availEl = document.getElementById("stat-available-medicines");
    var updatedEl = document.getElementById("stat-last-updated");
    var statusEl = document.getElementById("stat-inventory-status");

    var availableCount = 0;
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].availability === "Available") availableCount++;
    }

    var dateVal = (state.metadata && state.metadata.lastConfirmedDate) ||
                  (state.config && state.config.inventory && state.config.inventory.lastConfirmedUpdate) || "";
    var staleInfo = computeStaleness(
      dateVal,
      (state.config && state.config.inventory && state.config.inventory.staleAfterDays) || 7
    );

    if (totalEl) totalEl.textContent = String(state.items.length);
    if (availEl) availEl.textContent = String(availableCount);
    if (updatedEl) updatedEl.textContent = App.formatDisplayDate(dateVal, lang);

    if (statusEl) {
      if (state.usedFallback) {
        statusEl.textContent = invText.statusFallback || "Local Fallback Active";
      } else if (isDemo) {
        statusEl.textContent = invText.statusDemo || "Illustrative Demo Catalogue";
      } else if (staleInfo.isStale) {
        statusEl.textContent = invText.statusStale || "Review Recommended (>7 Days)";
      } else {
        statusEl.textContent = invText.statusFresh || "Published Record";
      }
    }

    var alertsBox = document.getElementById("inventory-alerts");
    if (alertsBox) {
      var alertsHtml = [];
      if (isDemo) {
        alertsHtml.push(
          '<div class="alert-box"><span data-lucide="info"></span><span>' +
          App.escapeHtml(invText.demoNotice || "") +
          "</span></div>"
        );
      }
      if (state.usedFallback) {
        alertsHtml.push(
          '<div class="alert-box alert-box--warning"><span data-lucide="triangle-exclamation-point"></span><span>' +
          App.escapeHtml(invText.fallbackNotice || "") +
          "</span></div>"
        );
      }
      if (!isDemo && staleInfo.isStale) {
        alertsHtml.push(
          '<div class="alert-box alert-box--warning"><span data-lucide="triangle-exclamation-point"></span><span>' +
          App.escapeHtml(invText.staleNotice || "") +
          "</span></div>"
        );
      }
      alertsBox.innerHTML = alertsHtml.join("");
      if (global.lucide) global.lucide.createIcons(alertsBox);
    }
  }

  function renderTableAndList() {
    var dict = Lang.getDictionary();
    var invText = dict.inventory || {};
    var isHospital = Boolean(state.config && state.config.hospitalPharmacyMode);

    var total = state.filtered.length;
    var totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    var startIdx = (state.page - 1) * state.pageSize;
    var endIdx = Math.min(startIdx + state.pageSize, total);
    var pageItems = state.filtered.slice(startIdx, endIdx);

    // Toggle hospital-only columns
    var hospitalCols = document.querySelectorAll("[data-hospital-col]");
    for (var h = 0; h < hospitalCols.length; h++) {
      hospitalCols[h].classList.toggle("is-hidden", !isHospital);
    }

    // Results count
    var countEl = document.getElementById("inv-results-count");
    if (countEl) {
      if (total === 0) {
        countEl.textContent = (invText.resultsShowing || "Showing") + " 0 " + (invText.resultsItems || "items");
      } else {
        countEl.textContent =
          (invText.resultsShowing || "Showing") + " " +
          (startIdx + 1) + "–" + endIdx + " " +
          (invText.resultsOf || "of") + " " + total + " " +
          (invText.resultsItems || "items");
      }
    }

    var tbody = document.getElementById("inventory-table-body");
    var mobileList = document.getElementById("inventory-mobile-list");
    var tableWrap = document.getElementById("inventory-table-wrap");
    var emptyEl = document.getElementById("inventory-empty");
    var paginationWrap = document.getElementById("inventory-pagination");

    if (total === 0) {
      if (tableWrap) tableWrap.classList.add("is-hidden");
      if (mobileList) mobileList.classList.add("is-hidden");
      if (emptyEl) emptyEl.classList.remove("is-hidden");
      if (paginationWrap) paginationWrap.classList.add("is-hidden");
      return;
    }

    if (tableWrap) tableWrap.classList.remove("is-hidden");
    if (mobileList) mobileList.classList.remove("is-hidden");
    if (emptyEl) emptyEl.classList.add("is-hidden");
    if (paginationWrap) paginationWrap.classList.remove("is-hidden");

    if (tbody) {
      var rowsHtml = [];
      for (var i = 0; i < pageItems.length; i++) {
        var item = pageItems[i];
        var srNo = startIdx + i + 1;
        var st = getStatusMeta(item.availability, invText);
        var rxBadge = item.requiresPrescription
          ? '<span class="med-rx-badge">' + App.escapeHtml(invText.rxTag || "Rx Required") + "</span>"
          : "";
        var dosageSub = item.dosageForm
          ? '<span class="med-dosage-sub">' + App.escapeHtml(item.dosageForm) + "</span>"
          : "";

        var row =
          "<tr>" +
          "<td>" + srNo + "</td>" +
          '<td><span class="med-name-primary">' + App.escapeHtml(item.name) + "</span>" + dosageSub + rxBadge + "</td>" +
          "<td>" + App.escapeHtml(item.genericName) + "</td>" +
          "<td>" + App.escapeHtml(item.strength) + "</td>" +
          "<td>" + App.escapeHtml(item.category) + "</td>";

        if (isHospital) {
          row +=
            "<td>" + App.escapeHtml(item.manufacturer || "—") + "</td>" +
            "<td>" + App.escapeHtml(item.packSize || "—") + "</td>" +
            "<td>" + (item.ptr ? "₹" + App.escapeHtml(item.ptr) : "—") + "</td>" +
            "<td>" + (item.ptc ? "₹" + App.escapeHtml(item.ptc) : "—") + "</td>";
        }

        row +=
          '<td><span class="status-badge ' + st.cls + '">' +
          '<span data-lucide="' + st.icon + '"></span>' +
          "<span>" + App.escapeHtml(st.label) + "</span></span></td>" +
          "</tr>";

        rowsHtml.push(row);
      }
      tbody.innerHTML = rowsHtml.join("");
      if (global.lucide) global.lucide.createIcons(tbody);
    }

    if (mobileList) {
      var mobHtml = [];
      for (var m = 0; m < pageItems.length; m++) {
        var mItem = pageItems[m];
        var mSt = getStatusMeta(mItem.availability, invText);
        var mRx = mItem.requiresPrescription
          ? '<span class="med-rx-badge">' + App.escapeHtml(invText.rxTag || "Rx Required") + "</span>"
          : "";
        var extraMeta = isHospital && mItem.ptc
          ? " · MRP/PTC: ₹" + App.escapeHtml(mItem.ptc)
          : "";

        mobHtml.push(
          '<div class="med-mobile-row">' +
          '<div class="med-mobile-row__top">' +
          '<div><span class="med-name-primary">' + App.escapeHtml(mItem.name) + "</span>" + mRx + "</div>" +
          '<span class="status-badge ' + mSt.cls + '"><span data-lucide="' + mSt.icon + '"></span><span>' + App.escapeHtml(mSt.label) + "</span></span>" +
          "</div>" +
          '<div class="med-mobile-row__meta">' +
          "<span>" + App.escapeHtml(mItem.genericName) + "</span>" +
          "<span>• " + App.escapeHtml(mItem.strength) + "</span>" +
          "<span>• " + App.escapeHtml(mItem.category) + extraMeta + "</span>" +
          "</div></div>"
        );
      }
      mobileList.innerHTML = mobHtml.join("");
      if (global.lucide) global.lucide.createIcons(mobileList);
    }

    // Pagination buttons
    var prevBtn = document.getElementById("inv-prev-page");
    var nextBtn = document.getElementById("inv-next-page");
    var pageInfo = document.getElementById("inv-page-info");
    if (prevBtn) prevBtn.disabled = state.page <= 1;
    if (nextBtn) nextBtn.disabled = state.page >= totalPages;
    if (pageInfo) {
      pageInfo.textContent = (invText.pageLabel || "Page") + " " + state.page + " / " + totalPages;
    }
  }

  function syncRxTabsUi() {
    var tabs = document.querySelectorAll("[data-rx-tab]");
    for (var i = 0; i < tabs.length; i++) {
      var val = tabs[i].getAttribute("data-rx-tab");
      var active = val === state.rxFilter;
      tabs[i].classList.toggle("is-active", active);
      tabs[i].setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function clearAllFilters() {
    state.search = "";
    state.category = "all";
    state.availability = "all";
    state.rxFilter = "all";
    state.sort = "default";
    state.filterGroup = "";
    state.page = 1;

    var searchEl = document.getElementById("inv-search");
    var catEl = document.getElementById("inv-category");
    var availEl = document.getElementById("inv-availability");
    var sortEl = document.getElementById("inv-sort");

    if (searchEl) searchEl.value = "";
    if (catEl) catEl.value = "all";
    if (availEl) availEl.value = "all";
    if (sortEl) sortEl.value = "default";
    syncRxTabsUi();
    applyFilterAndSort();
    renderTableAndList();
  }

  function applyQuickFilter(filterType, filterValue) {
    state.search = "";
    state.availability = "all";
    state.sort = "default";
    state.page = 1;
    state.filterGroup = "";
    state.category = "all";
    state.rxFilter = "all";

    if (filterType === "category") {
      state.category = filterValue;
    } else if (filterType === "rx") {
      state.rxFilter = "rx";
    } else if (filterType === "group") {
      state.filterGroup = filterValue;
    }

    var searchEl = document.getElementById("inv-search");
    var catEl = document.getElementById("inv-category");
    var availEl = document.getElementById("inv-availability");
    if (searchEl) searchEl.value = "";
    if (availEl) availEl.value = "all";
    if (catEl) catEl.value = state.category;

    syncRxTabsUi();
    applyFilterAndSort();
    renderTableAndList();

    var section = document.getElementById("medicine-availability");
    if (section) {
      section.scrollIntoView({ behavior: "smooth" });
    }
  }

  function readQueryParams() {
    var params = new URLSearchParams(global.location.search || "");
    var cat = params.get("category");
    var grp = params.get("group");
    var rx = params.get("rx");
    var q = params.get("q");

    if (q) state.search = q;
    if (cat) state.category = cat;
    if (grp && CATEGORY_GROUPS[grp]) state.filterGroup = grp;
    if (rx === "rx" || rx === "otc") state.rxFilter = rx;
  }

  function bindControls() {
    var searchEl = document.getElementById("inv-search");
    var catEl = document.getElementById("inv-category");
    var availEl = document.getElementById("inv-availability");
    var sortEl = document.getElementById("inv-sort");
    var clearBtns = document.querySelectorAll("[data-inv-clear]");
    var prevBtn = document.getElementById("inv-prev-page");
    var nextBtn = document.getElementById("inv-next-page");
    var perPageEl = document.getElementById("inv-per-page");
    var rxTabs = document.querySelectorAll("[data-rx-tab]");

    if (searchEl) {
      searchEl.value = state.search;
      searchEl.addEventListener("input", function (e) {
        state.search = e.target.value || "";
        state.page = 1;
        applyFilterAndSort();
        renderTableAndList();
      });
    }

    if (catEl) {
      catEl.addEventListener("change", function (e) {
        state.filterGroup = "";
        state.category = e.target.value;
        state.page = 1;
        applyFilterAndSort();
        renderTableAndList();
      });
    }

    if (availEl) {
      availEl.addEventListener("change", function (e) {
        state.availability = e.target.value;
        state.page = 1;
        applyFilterAndSort();
        renderTableAndList();
      });
    }

    if (sortEl) {
      sortEl.addEventListener("change", function (e) {
        state.sort = e.target.value;
        state.page = 1;
        applyFilterAndSort();
        renderTableAndList();
      });
    }

    if (perPageEl) {
      perPageEl.value = String(state.pageSize);
      perPageEl.addEventListener("change", function (e) {
        var val = parseInt(e.target.value, 10);
        if (!isNaN(val) && val > 0) {
          state.pageSize = val;
          state.page = 1;
          renderTableAndList();
        }
      });
    }

    for (var i = 0; i < clearBtns.length; i++) {
      clearBtns[i].addEventListener("click", clearAllFilters);
    }

    for (var r = 0; r < rxTabs.length; r++) {
      rxTabs[r].addEventListener("click", function (e) {
        state.filterGroup = "";
        state.rxFilter = e.currentTarget.getAttribute("data-rx-tab") || "all";
        state.page = 1;
        syncRxTabsUi();
        applyFilterAndSort();
        renderTableAndList();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        if (state.page > 1) {
          state.page--;
          renderTableAndList();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        var totalPages = Math.max(1, Math.ceil(state.filtered.length / state.pageSize));
        if (state.page < totalPages) {
          state.page++;
          renderTableAndList();
        }
      });
    }
  }

  function initInventory(config, options) {
    var root = document.getElementById("inventory-root");
    if (!root) return Promise.resolve();

    state.config = config;
    state.isFullPage = Boolean(options && options.isFullPage);
    var invCfg = (config && config.inventory) || {};
    state.pageSize = state.isFullPage ? (invCfg.fullPageSize || 20) : (invCfg.homepagePageSize || 8);

    readQueryParams();
    bindControls();

    return loadInventoryData(config)
      .then(function (data) {
        state.metadata = data.metadata || {};
        state.items = Array.isArray(data.medicines) ? data.medicines : [];
        populateCategoryOptions();
        syncRxTabsUi();
        applyFilterAndSort();
        renderMetaAndAlerts();
        renderTableAndList();
      })
      .catch(function (err) {
        console.error("Inventory load error:", err);
        state.items = [];
        state.filtered = [];
        renderMetaAndAlerts();
        renderTableAndList();
      });
  }

  function refreshLanguage() {
    if (!document.getElementById("inventory-root")) return;
    populateCategoryOptions();
    renderMetaAndAlerts();
    renderTableAndList();
  }

  global.PharmacyInventory = {
    initInventory: initInventory,
    refreshLanguage: refreshLanguage,
    applyQuickFilter: applyQuickFilter,
    clearAllFilters: clearAllFilters
  };
})(window);
