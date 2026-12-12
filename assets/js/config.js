/* ==========================================================================
   Aarogya Medicos by Zamify — Configuration & Safe DOM Utilities
   ========================================================================== */
(function (global) {
  "use strict";

  var ESCAPE_MAP = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value).replace(/[&<>"']/g, function (ch) {
      return ESCAPE_MAP[ch];
    });
  }

  function safeUrl(url, allowedProtocols) {
    if (!url || typeof url !== "string") return "";
    var trimmed = url.trim();
    if (!trimmed) return "";
    if (trimmed.charAt(0) === "#" || trimmed.charAt(0) === "/") {
      return trimmed;
    }
    var protocols = allowedProtocols || ["https:", "http:"];
    try {
      var parsed = new URL(trimmed, global.location.href);
      if (protocols.indexOf(parsed.protocol) !== -1) {
        return parsed.href;
      }
    } catch (e) {
      return "";
    }
    return "";
  }

  function cleanPhoneNumber(raw) {
    if (!raw) return "";
    return String(raw).replace(/[^+\d]/g, "");
  }

  function formatPhoneHref(raw) {
    var cleaned = cleanPhoneNumber(raw);
    if (!cleaned || cleaned.replace(/\D/g, "").length < 7) return "";
    return "tel:" + cleaned;
  }

  function formatWhatsappHref(raw, message) {
    var digits = String(raw || "").replace(/\D/g, "");
    if (!digits || digits.length < 10) return "";
    var base = "https://wa.me/" + digits;
    if (message) {
      return base + "?text=" + encodeURIComponent(message);
    }
    return base;
  }

  function formatMailHref(email) {
    if (!email || typeof email !== "string") return "";
    var trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "";
    if (trimmed.indexOf(".invalid") !== -1) return "";
    return "mailto:" + trimmed;
  }

  function getLocalizedField(obj, key, lang) {
    if (!obj) return "";
    if (lang === "hi") {
      var hiVal = obj[key + "Hi"];
      if (hiVal !== undefined && hiVal !== null && hiVal !== "") {
        return hiVal;
      }
    }
    return obj[key] !== undefined && obj[key] !== null ? obj[key] : "";
  }

  function formatDisplayDate(isoDateStr, lang) {
    if (!isoDateStr) return "—";
    var d = new Date(isoDateStr + "T00:00:00");
    if (isNaN(d.getTime())) return String(isoDateStr);
    try {
      return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      }).format(d);
    } catch (e) {
      return String(isoDateStr);
    }
  }

  function applyThemeColors(config) {
    if (!config || !config.branding || !config.branding.colors) return;
    var c = config.branding.colors;
    var root = document.documentElement.style;
    var mapping = {
      "--color-primary": c.primary,
      "--color-primary-dark": c.primaryDark,
      "--color-secondary": c.secondary,
      "--color-mint": c.mintBg,
      "--color-bg-main": c.mainBg,
      "--color-bg-alt": c.secondaryBg,
      "--color-text": c.textPrimary,
      "--color-text-secondary": c.textSecondary,
      "--color-border": c.border
    };
    for (var prop in mapping) {
      if (Object.prototype.hasOwnProperty.call(mapping, prop) && mapping[prop]) {
        root.setProperty(prop, mapping[prop]);
      }
    }
  }

  function resolveCanonicalWebsiteUrl(config) {
    if (config && config.website && config.website.qrTargetUrl) {
      var explicit = safeUrl(config.website.qrTargetUrl, ["https:", "http:"]);
      if (explicit) return explicit;
    }
    if (config && config.website && config.website.canonicalUrl && !config.website.useCurrentUrlForQr) {
      var canonical = safeUrl(config.website.canonicalUrl, ["https:", "http:"]);
      if (canonical) return canonical;
    }
    var loc = global.location;
    if (loc && (loc.protocol === "http:" || loc.protocol === "https:")) {
      var path = loc.pathname || "/";
      path = path.replace(/\/(index|medicines|print-qr|privacy-policy|disclaimer|404)\.html$/i, "/");
      if (!path.endsWith("/")) path += "/";
      return loc.origin + path;
    }
    if (config && config.website && config.website.canonicalUrl) {
      return config.website.canonicalUrl;
    }
    return "https://zamify.online";
  }

  function loadConfig() {
    return fetch("data/pharmacy-config.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("Config HTTP " + res.status);
        return res.json();
      });
  }

  function applySeoMetadata(config) {
    if (!config) return;
    var robotsMeta = document.querySelector('meta[name="robots"]');
    var isIndexable = !config.demoMode && config.seo && config.seo.enableIndexing;

    if (robotsMeta) {
      robotsMeta.setAttribute("content", isIndexable ? "index, follow" : "noindex, nofollow");
    }

    var ldNode = document.getElementById("pharmacy-structured-data");
    if (!isIndexable) {
      if (ldNode) ldNode.parentNode.removeChild(ldNode);
      return;
    }

    // Production SEO: emit Pharmacy schema ONLY when demoMode is false and indexing enabled
    var schema = {
      "@context": "https://schema.org",
      "@type": "Pharmacy",
      "name": config.pharmacy.name,
      "url": resolveCanonicalWebsiteUrl(config),
      "address": {
        "@type": "PostalAddress",
        "streetAddress": config.location.address,
        "addressLocality": config.location.city,
        "addressRegion": config.location.state,
        "postalCode": config.location.pinCode,
        "addressCountry": "IN"
      }
    };
    if (config.contact && config.contact.phone) {
      schema.telephone = config.contact.phone;
    }
    if (config.contact && config.contact.hoursStructured) {
      schema.openingHours = config.contact.hoursStructured;
    }
    if (!ldNode) {
      ldNode = document.createElement("script");
      ldNode.type = "application/ld+json";
      ldNode.id = "pharmacy-structured-data";
      document.head.appendChild(ldNode);
    }
    ldNode.textContent = JSON.stringify(schema);
  }

  function renderSharedChrome(config, translations, lang) {
    if (!config) return;
    var t = (translations && translations[lang]) || (translations && translations.en) || {};
    var isDemo = Boolean(config.demoMode);

    // Demo banner
    var demoBanner = document.getElementById("demo-notice-bar");
    if (demoBanner) {
      demoBanner.classList.toggle("is-hidden", !isDemo);
      var devLink = demoBanner.querySelector("[data-dev-link]");
      if (devLink && config.developer && config.developer.url) {
        devLink.href = safeUrl(config.developer.url) || "https://zamify.online";
      }
    }

    // Logos
    var desktopLogos = document.querySelectorAll("[data-brand-logo-desktop]");
    desktopLogos.forEach(function (img) {
      if (config.branding && config.branding.logoPath) {
        img.src = config.branding.logoPath;
        img.alt = config.pharmacy.name + " logo";
      }
    });
    var mobileLogos = document.querySelectorAll("[data-brand-logo-mobile]");
    mobileLogos.forEach(function (img) {
      if (config.branding && config.branding.mobileLogoPath) {
        img.src = config.branding.mobileLogoPath;
        img.alt = config.pharmacy.name + " logo";
      }
    });
    var darkLogos = document.querySelectorAll("[data-brand-logo-dark]");
    darkLogos.forEach(function (img) {
      if (config.branding && config.branding.logoDarkPath) {
        img.src = config.branding.logoDarkPath;
        img.alt = config.pharmacy.name + " logo";
      }
    });

    // Top bar location & hours & optional phone
    var cityText = getLocalizedField(config.location, "city", lang);
    var stateText = getLocalizedField(config.location, "state", lang);
    var topLocation = document.getElementById("topbar-location");
    if (topLocation) {
      topLocation.textContent = cityText + ", " + stateText;
    }

    var hoursText = getLocalizedField(config.contact, "hours", lang);
    var topHours = document.getElementById("topbar-hours");
    if (topHours) {
      topHours.textContent = hoursText;
    }

    var phoneHref = formatPhoneHref(config.contact && config.contact.phone);
    var topPhoneWrap = document.getElementById("topbar-phone-wrap");
    var topPhoneLink = document.getElementById("topbar-phone-link");
    var topDemoNote = document.getElementById("topbar-demo-note");
    if (topPhoneWrap && topPhoneLink) {
      if (phoneHref) {
        topPhoneWrap.classList.remove("is-hidden");
        topPhoneLink.href = phoneHref;
        topPhoneLink.textContent = config.contact.phoneDisplay || config.contact.phone;
        if (topDemoNote) topDemoNote.classList.add("is-hidden");
      } else {
        topPhoneWrap.classList.add("is-hidden");
        if (topDemoNote) topDemoNote.classList.toggle("is-hidden", !isDemo);
      }
    }

    // Header Contact Pharmacy button (shown only when real contact phone is configured)
    var headerContactBtn = document.getElementById("header-contact-btn");
    var mobileDrawerCtaWrap = document.getElementById("mobile-nav-cta-wrap");
    var mobileDrawerCtaBtn = document.getElementById("mobile-nav-cta-btn");
    if (headerContactBtn) {
      if (phoneHref) {
        headerContactBtn.href = phoneHref;
        headerContactBtn.classList.remove("is-hidden");
      } else {
        headerContactBtn.classList.add("is-hidden");
      }
    }
    if (mobileDrawerCtaWrap && mobileDrawerCtaBtn) {
      if (phoneHref) {
        mobileDrawerCtaBtn.href = phoneHref;
        mobileDrawerCtaWrap.classList.remove("is-hidden");
      } else {
        mobileDrawerCtaWrap.classList.add("is-hidden");
      }
    }

    // Footer dynamic details
    var footerNameNodes = document.querySelectorAll("[data-pharmacy-name]");
    footerNameNodes.forEach(function (el) {
      el.textContent = config.pharmacy.name;
    });

    var footerIntro = document.getElementById("footer-pharmacy-desc");
    if (footerIntro) {
      footerIntro.textContent = getLocalizedField(config.pharmacy, "introduction", lang);
    }

    var footerAddr = document.getElementById("footer-address");
    if (footerAddr) {
      footerAddr.textContent = getLocalizedField(config.location, "address", lang) + " - " + (config.location.pinCode || "");
    }

    var footerHours = document.getElementById("footer-hours");
    if (footerHours) {
      footerHours.textContent = hoursText;
    }

    var footerPhoneItem = document.getElementById("footer-phone-item");
    var footerPhoneLink = document.getElementById("footer-phone-link");
    if (footerPhoneItem && footerPhoneLink) {
      if (phoneHref) {
        footerPhoneItem.classList.remove("is-hidden");
        footerPhoneLink.href = phoneHref;
        footerPhoneLink.textContent = config.contact.phoneDisplay || config.contact.phone;
      } else {
        footerPhoneItem.classList.add("is-hidden");
      }
    }

    var mailHref = formatMailHref(config.contact && config.contact.email);
    var footerEmailItem = document.getElementById("footer-email-item");
    var footerEmailLink = document.getElementById("footer-email-link");
    if (footerEmailItem && footerEmailLink) {
      if (mailHref) {
        footerEmailItem.classList.remove("is-hidden");
        footerEmailLink.href = mailHref;
        footerEmailLink.textContent = config.contact.email;
      } else {
        footerEmailItem.classList.add("is-hidden");
      }
    }

    var yearEl = document.getElementById("footer-year");
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    var devBrandLink = document.getElementById("footer-developer-link");
    if (devBrandLink && config.developer) {
      devBrandLink.textContent = config.developer.name || "Zamify";
      devBrandLink.href = safeUrl(config.developer.url) || "https://zamify.online";
    }

    // Mobile Floating Action Bar
    renderMobileFloatingBar(config, t);
  }

  function renderMobileFloatingBar(config, t) {
    var bar = document.getElementById("mobile-action-bar");
    if (!bar) return;

    var phoneHref = formatPhoneHref(config.contact && config.contact.phone);
    var waHref = formatWhatsappHref(
      config.contact && config.contact.whatsapp,
      config.contact && config.contact.whatsappPrefill
    );
    var mapsHref = safeUrl(config.location && config.location.googleMapsUrl);
    var mobileLabels = (t && t.mobileBar) || {};

    var actions = [];
    if (phoneHref) {
      actions.push(
        '<a class="mobile-action-btn mobile-action-btn--primary" href="' + escapeHtml(phoneHref) + '">' +
        '<span data-lucide="phone"></span><span>' + escapeHtml(mobileLabels.call || "Call Pharmacy") + "</span></a>"
      );
    }
    if (waHref) {
      actions.push(
        '<a class="mobile-action-btn" href="' + escapeHtml(waHref) + '" target="_blank" rel="noopener noreferrer">' +
        '<span data-lucide="message-circle"></span><span>' + escapeHtml(mobileLabels.whatsapp || "WhatsApp") + "</span></a>"
      );
    }
    if (mapsHref) {
      actions.push(
        '<a class="mobile-action-btn" href="' + escapeHtml(mapsHref) + '" target="_blank" rel="noopener noreferrer">' +
        '<span data-lucide="navigation"></span><span>' + escapeHtml(mobileLabels.directions || "Directions") + "</span></a>"
      );
    }

    if (actions.length > 0) {
      bar.innerHTML = '<div class="mobile-action-bar__grid">' + actions.join("") + "</div>";
      document.body.classList.add("has-mobile-bar");
    } else if (config.demoMode) {
      bar.innerHTML =
        '<div class="mobile-action-demo">' +
        '<span>' + escapeHtml(mobileLabels.demoLabel || "Demo Mode — Configure store phone & maps in config") + "</span>" +
        '<a class="btn btn--primary btn--sm" href="index.html#contact">' + escapeHtml((t.nav && t.nav.contact) || "Contact") + "</a>" +
        "</div>";
      document.body.classList.add("has-mobile-bar");
    } else {
      bar.classList.add("is-hidden");
      document.body.classList.remove("has-mobile-bar");
    }

    if (global.lucide && typeof global.lucide.createIcons === "function") {
      global.lucide.createIcons(bar);
    }
  }

  global.PharmacyApp = {
    escapeHtml: escapeHtml,
    safeUrl: safeUrl,
    formatPhoneHref: formatPhoneHref,
    formatWhatsappHref: formatWhatsappHref,
    formatMailHref: formatMailHref,
    getLocalizedField: getLocalizedField,
    formatDisplayDate: formatDisplayDate,
    applyThemeColors: applyThemeColors,
    resolveCanonicalWebsiteUrl: resolveCanonicalWebsiteUrl,
    loadConfig: loadConfig,
    applySeoMetadata: applySeoMetadata,
    renderSharedChrome: renderSharedChrome
  };
})(window);
