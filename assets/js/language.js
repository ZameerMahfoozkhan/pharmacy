/* ==========================================================================
   Aarogya Medicos by Zamify — Bilingual English / Hindi Switcher
   ========================================================================== */
(function (global) {
  "use strict";

  var STORAGE_KEY = "zamify_pharmacy_lang";
  var translationsData = null;
  var currentLang = "en";
  var listeners = [];

  function getSavedLanguage() {
    try {
      var saved = global.localStorage.getItem(STORAGE_KEY);
      if (saved === "hi" || saved === "en") return saved;
    } catch (e) {
      // Ignore storage restrictions
    }
    return "en";
  }

  function saveLanguage(lang) {
    try {
      global.localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {
      // Ignore storage restrictions
    }
  }

  function lookup(dict, dottedKey) {
    if (!dict || !dottedKey) return undefined;
    var parts = dottedKey.split(".");
    var cursor = dict;
    for (var i = 0; i < parts.length; i++) {
      if (cursor === null || cursor === undefined) return undefined;
      cursor = cursor[parts[i]];
    }
    return cursor;
  }

  function loadTranslations() {
    return fetch("data/translations.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("Translations HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        translationsData = data;
        currentLang = getSavedLanguage();
        return data;
      });
  }

  function applyTranslationsToDom() {
    if (!translationsData) return;
    var dict = translationsData[currentLang] || translationsData.en;
    document.documentElement.lang = currentLang === "hi" ? "hi" : "en";

    var textEls = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < textEls.length; i++) {
      var el = textEls[i];
      var key = el.getAttribute("data-i18n");
      var val = lookup(dict, key);
      if (typeof val === "string") {
        el.textContent = val;
      }
    }

    var placeholderEls = document.querySelectorAll("[data-i18n-placeholder]");
    for (var j = 0; j < placeholderEls.length; j++) {
      var pEl = placeholderEls[j];
      var pKey = pEl.getAttribute("data-i18n-placeholder");
      var pVal = lookup(dict, pKey);
      if (typeof pVal === "string") {
        pEl.setAttribute("placeholder", pVal);
      }
    }

    var ariaEls = document.querySelectorAll("[data-i18n-aria]");
    for (var k = 0; k < ariaEls.length; k++) {
      var aEl = ariaEls[k];
      var aKey = aEl.getAttribute("data-i18n-aria");
      var aVal = lookup(dict, aKey);
      if (typeof aVal === "string") {
        aEl.setAttribute("aria-label", aVal);
      }
    }

    var toggleBtns = document.querySelectorAll("[data-lang-toggle]");
    for (var m = 0; m < toggleBtns.length; m++) {
      var btn = toggleBtns[m];
      var labelEl = btn.querySelector("[data-lang-label]") || btn;
      if (dict.meta && dict.meta.switchToLabel) {
        labelEl.textContent = dict.meta.switchToLabel;
      }
      if (dict.meta && dict.meta.switchAriaLabel) {
        btn.setAttribute("aria-label", dict.meta.switchAriaLabel);
      }
    }
  }

  function setLanguage(lang) {
    if (lang !== "en" && lang !== "hi") return;
    currentLang = lang;
    saveLanguage(lang);
    applyTranslationsToDom();
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](currentLang, translationsData);
      } catch (e) {
        console.error("Language listener error:", e);
      }
    }
  }

  function toggleLanguage() {
    setLanguage(currentLang === "en" ? "hi" : "en");
  }

  function initSwitcherButtons() {
    var btns = document.querySelectorAll("[data-lang-toggle]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        toggleLanguage();
      });
    }
  }

  global.PharmacyLang = {
    loadTranslations: loadTranslations,
    applyTranslationsToDom: applyTranslationsToDom,
    setLanguage: setLanguage,
    toggleLanguage: toggleLanguage,
    initSwitcherButtons: initSwitcherButtons,
    getLanguage: function () {
      return currentLang;
    },
    getDictionary: function () {
      return translationsData ? (translationsData[currentLang] || translationsData.en) : {};
    },
    getAllTranslations: function () {
      return translationsData || {};
    },
    onChange: function (fn) {
      if (typeof fn === "function") listeners.push(fn);
    }
  };
})(window);
