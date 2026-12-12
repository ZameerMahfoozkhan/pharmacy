/* ==========================================================================
   Aarogya Medicos by Zamify — Application Orchestrator & Section Renderers
   ========================================================================== */
(function (global) {
  "use strict";

  var App = global.PharmacyApp;
  var Lang = global.PharmacyLang;
  var Inventory = global.PharmacyInventory;
  var Qr = global.PharmacyQr;

  var appConfig = null;

  var CATEGORY_ICONS = [
    "clipboard-check",
    "stethoscope",
    "sparkles",
    "activity",
    "baby",
    "briefcase-medical",
    "heart-pulse",
    "thermometer"
  ];

  var TRANSPARENCY_ICONS = [
    "file-text",
    "user-check",
    "map-pin",
    "tablets",
    "phone",
    "qr-code"
  ];

  function renderHeroSection(config, lang) {
    var heroDesc = document.getElementById("hero-description");
    if (heroDesc && lang === "en" && config.pharmacy && config.pharmacy.introduction) {
      heroDesc.textContent = config.pharmacy.introduction;
    } else if (heroDesc && lang === "hi" && config.pharmacy && config.pharmacy.introductionHi) {
      heroDesc.textContent = config.pharmacy.introductionHi;
    }

    var heroImg = document.getElementById("hero-pharmacy-img");
    if (heroImg && config.images && config.images.hero) {
      heroImg.src = config.images.hero;
      if (config.images.heroAlt) heroImg.alt = config.images.heroAlt;
    }
  }

  function renderLicenceSection(config, t, lang) {
    var root = document.getElementById("licence-panel-body");
    if (!root || !config) return;

    var lt = (t && t.licence) || {};
    var isDemo = Boolean(config.demoMode);
    var legalName = App.getLocalizedField(config.pharmacy, "legalName", lang);
    var tradeName = config.pharmacy.name;
    var holderName = App.getLocalizedField(config.licences, "holderName", lang);
    var address = App.getLocalizedField(config.location, "address", lang) +
      (config.location.pinCode ? " – " + config.location.pinCode : "");

    var samplePill = document.getElementById("licence-sample-badge");
    if (samplePill) {
      samplePill.classList.toggle("is-hidden", !isDemo);
    }

    var records = (config.licences && Array.isArray(config.licences.records)) ? config.licences.records : [];
    var recordsHtml = records.map(function (rec) {
      return (
        '<article class="licence-record-card">' +
        '<span class="licence-record-card__form">' + App.escapeHtml(App.getLocalizedField(rec, "form", lang)) + "</span>" +
        '<dl class="licence-dl">' +
        '<div class="licence-dl__row"><dt>' + App.escapeHtml(lt.fieldNumber || "Retail Drug Licence Number") + "</dt>" +
        "<dd>" + App.escapeHtml(rec.licenceNumber) + "</dd></div>" +
        '<div class="licence-dl__row"><dt>' + App.escapeHtml(lt.fieldType || "Licence Type") + "</dt>" +
        "<dd>" + App.escapeHtml(App.getLocalizedField(rec, "licenceType", lang)) + "</dd></div>" +
        '<div class="licence-dl__row"><dt>' + App.escapeHtml(lt.fieldAuthority || "Issuing Authority") + "</dt>" +
        "<dd>" + App.escapeHtml(App.getLocalizedField(rec, "issuingAuthority", lang)) + "</dd></div>" +
        (rec.issueDate
          ? '<div class="licence-dl__row"><dt>' + App.escapeHtml(lt.fieldIssueDate || "Issue Date") + "</dt><dd>" + App.escapeHtml(rec.issueDate) + "</dd></div>"
          : "") +
        (rec.validity
          ? '<div class="licence-dl__row"><dt>' + App.escapeHtml(lt.fieldValidity || "Validity") + "</dt><dd>" + App.escapeHtml(App.getLocalizedField(rec, "validity", lang)) + "</dd></div>"
          : "") +
        "</dl></article>"
      );
    }).join("");

    var docPreview = (config.licences && config.licences.documentPreview) || {};
    var docUrl = App.safeUrl(docPreview.url);
    var docBoxHtml = "";
    if (docPreview.available && docUrl) {
      docBoxHtml =
        '<div class="licence-doc-box">' +
        '<div class="licence-doc-box__info"><span data-lucide="file-text"></span><div>' +
        "<strong>" + App.escapeHtml(lt.docTitle || "Licence Document Preview") + "</strong>" +
        '<p class="med-dosage-sub">' + App.escapeHtml(docPreview.title || "") + "</p></div></div>" +
        '<a class="btn btn--primary btn--sm" href="' + App.escapeHtml(docUrl) + '" target="_blank" rel="noopener noreferrer">' +
        '<span data-lucide="external-link"></span><span>' + App.escapeHtml(lt.docViewBtn || "View Verified Licence Document") + "</span></a>" +
        "</div>";
    } else if (isDemo) {
      docBoxHtml =
        '<div class="licence-doc-box">' +
        '<div class="licence-doc-box__info"><span data-lucide="shield-check"></span><div>' +
        "<strong>" + App.escapeHtml(lt.docTitle || "Licence Document Preview") + "</strong>" +
        '<p style="margin:0.2rem 0 0;font-size:0.88rem;color:#4D615C;">' + App.escapeHtml(lt.docSampleText || "") + "</p></div></div>" +
        "</div>";
    }

    root.innerHTML =
      '<div class="licence-overview-grid">' +
      '<div class="licence-field"><span class="licence-field__label">' + App.escapeHtml(lt.fieldLegalName || "Legal Pharmacy Name") + '</span><span class="licence-field__value">' + App.escapeHtml(legalName) + "</span></div>" +
      '<div class="licence-field"><span class="licence-field__label">' + App.escapeHtml(lt.fieldTradeName || "Trade Name") + '</span><span class="licence-field__value">' + App.escapeHtml(tradeName) + "</span></div>" +
      '<div class="licence-field"><span class="licence-field__label">' + App.escapeHtml(lt.fieldHolder || "Licence Holder") + '</span><span class="licence-field__value">' + App.escapeHtml(holderName) + "</span></div>" +
      '<div class="licence-field"><span class="licence-field__label">' + App.escapeHtml(lt.fieldAddress || "Licensed Premises Address") + '</span><span class="licence-field__value">' + App.escapeHtml(address) + "</span></div>" +
      "</div>" +
      '<div class="licence-records-grid">' + recordsHtml + "</div>" +
      docBoxHtml;

    if (global.lucide) global.lucide.createIcons(root);
  }

  function renderPharmacistsSection(config, t, lang) {
    var root = document.getElementById("pharmacist-list");
    if (!root || !config) return;

    var pt = (t && t.pharmacist) || {};
    var isDemo = Boolean(config.demoMode);
    var list = Array.isArray(config.pharmacists) ? config.pharmacists : [];

    root.innerHTML = list.map(function (ph) {
      var name = App.getLocalizedField(ph, "name", lang);
      var role = App.getLocalizedField(ph, "role", lang);
      var qual = App.getLocalizedField(ph, "qualification", lang);
      var auth = App.getLocalizedField(ph, "registrationAuthority", lang);
      var avail = App.getLocalizedField(ph, "availability", lang);
      var exp = App.getLocalizedField(ph, "experience", lang);
      var bio = App.getLocalizedField(ph, "bio", lang);
      var photo = ph.photo || "assets/images/pharmacist-demo.webp";

      var captionHtml = (isDemo || ph.isIllustrativePhoto)
        ? '<figcaption class="pharmacist-photo-caption">' + App.escapeHtml(pt.photoCaptionDemo || "Illustrative sample photograph") + "</figcaption>"
        : "";

      var expHtml = exp
        ? '<div><span class="pharmacist-meta__label">' + App.escapeHtml(pt.labelExperience || "Experience") + '</span><span class="pharmacist-meta__value">' + App.escapeHtml(exp) + "</span></div>"
        : "";

      return (
        '<article class="pharmacist-card">' +
        '<figure class="pharmacist-photo-wrap">' +
        '<div class="pharmacist-photo-frame">' +
        '<img src="' + App.escapeHtml(photo) + '" alt="' + App.escapeHtml(ph.photoAlt || name) + '" width="720" height="960" loading="lazy">' +
        "</div>" + captionHtml + "</figure>" +
        '<div class="pharmacist-details">' +
        '<span class="pharmacist-details__role">' + App.escapeHtml(role) + "</span>" +
        '<h3 class="pharmacist-details__name">' + App.escapeHtml(name) + "</h3>" +
        '<div class="pharmacist-meta-grid">' +
        '<div><span class="pharmacist-meta__label">' + App.escapeHtml(pt.labelQualification || "Qualification") + '</span><span class="pharmacist-meta__value">' + App.escapeHtml(qual) + "</span></div>" +
        '<div><span class="pharmacist-meta__label">' + App.escapeHtml(pt.labelRegNumber || "Registration No.") + '</span><span class="pharmacist-meta__value">' + App.escapeHtml(ph.registrationNumber) + "</span></div>" +
        '<div><span class="pharmacist-meta__label">' + App.escapeHtml(pt.labelAuthority || "Registration Authority") + '</span><span class="pharmacist-meta__value">' + App.escapeHtml(auth) + "</span></div>" +
        '<div><span class="pharmacist-meta__label">' + App.escapeHtml(pt.labelAvailability || "Availability") + '</span><span class="pharmacist-meta__value">' + App.escapeHtml(avail) + "</span></div>" +
        expHtml +
        "</div>" +
        '<p class="pharmacist-bio">' + App.escapeHtml(bio) + "</p>" +
        '<div class="dispensing-note">' +
        '<span data-lucide="shield-check"></span>' +
        "<div><strong>" + App.escapeHtml(pt.dispensingTitle || "Responsible Dispensing") + "</strong>" +
        "<p>" + App.escapeHtml(pt.dispensingText || "") + "</p></div>" +
        "</div>" +
        "</div></article>"
      );
    }).join("");

    if (global.lucide) global.lucide.createIcons(root);
  }

  function renderAboutSection(config, lang) {
    var copyEl = document.getElementById("about-paragraphs");
    if (copyEl && config.pharmacy) {
      var paras = (lang === "hi" && Array.isArray(config.pharmacy.aboutParagraphsHi))
        ? config.pharmacy.aboutParagraphsHi
        : (config.pharmacy.aboutParagraphs || []);
      copyEl.innerHTML = paras.map(function (p) {
        return "<p>" + App.escapeHtml(p) + "</p>";
      }).join("");
    }

    var expEl = document.getElementById("about-optional-history");
    if (expEl && config.pharmacy) {
      var note = App.getLocalizedField(config.pharmacy, "experienceNote", lang);
      if (note) {
        expEl.textContent = note;
        expEl.classList.remove("is-hidden");
      } else {
        expEl.classList.add("is-hidden");
      }
    }

    var imgEl = document.getElementById("about-pharmacy-img");
    if (imgEl && config.images && config.images.about) {
      imgEl.src = config.images.about;
      if (config.images.aboutAlt) imgEl.alt = config.images.aboutAlt;
    }
  }

  function renderCategoriesSection(t) {
    var grid = document.getElementById("categories-grid");
    if (!grid || !t || !t.categories) return;
    var items = t.categories.items || [];
    var browseLabel = t.categories.browseLink || "View in inventory";

    grid.innerHTML = items.map(function (cat, idx) {
      var icon = CATEGORY_ICONS[idx % CATEGORY_ICONS.length];
      var params = cat.filterType === "category"
        ? "category=" + encodeURIComponent(cat.filterValue)
        : (cat.filterType === "rx" ? "rx=rx" : "group=" + encodeURIComponent(cat.filterValue));

      return (
        '<a class="category-card" href="medicines.html?' + params + '" data-cat-filter-type="' + App.escapeHtml(cat.filterType) + '" data-cat-filter-val="' + App.escapeHtml(cat.filterValue) + '">' +
        "<div>" +
        '<div class="category-card__icon"><span data-lucide="' + icon + '"></span></div>' +
        '<h3 class="category-card__title">' + App.escapeHtml(cat.title) + "</h3>" +
        '<p class="category-card__desc">' + App.escapeHtml(cat.desc) + "</p>" +
        "</div>" +
        '<span class="category-card__link"><span>' + App.escapeHtml(browseLabel) + '</span><span data-lucide="arrow-right"></span></span>' +
        "</a>"
      );
    }).join("");

    // Enhance clicks on homepage to filter directly inside the homepage inventory section smoothly
    var cards = grid.querySelectorAll(".category-card");
    for (var i = 0; i < cards.length; i++) {
      cards[i].addEventListener("click", function (e) {
        if (document.getElementById("medicine-availability") && Inventory) {
          e.preventDefault();
          var ft = e.currentTarget.getAttribute("data-cat-filter-type");
          var fv = e.currentTarget.getAttribute("data-cat-filter-val");
          Inventory.applyQuickFilter(ft, fv);
        }
      });
    }

    if (global.lucide) global.lucide.createIcons(grid);
  }

  function renderTransparencySection(t) {
    var grid = document.getElementById("transparency-grid");
    if (!grid || !t || !t.transparency) return;
    var items = t.transparency.items || [];

    grid.innerHTML = items.map(function (item, idx) {
      var icon = TRANSPARENCY_ICONS[idx % TRANSPARENCY_ICONS.length];
      return (
        '<article class="transparency-card">' +
        '<div class="transparency-card__head">' +
        '<div class="transparency-card__icon"><span data-lucide="' + icon + '"></span></div>' +
        "<h3>" + App.escapeHtml(item.title) + "</h3>" +
        "</div>" +
        "<p>" + App.escapeHtml(item.desc) + "</p>" +
        "</article>"
      );
    }).join("");

    if (global.lucide) global.lucide.createIcons(grid);
  }

  function renderFaqSection(t) {
    var list = document.getElementById("faq-list");
    if (!list || !t || !t.faq) return;
    var items = t.faq.items || [];

    list.innerHTML = items.map(function (item, idx) {
      var openClass = idx === 0 ? " is-open" : "";
      var expanded = idx === 0 ? "true" : "false";
      var panelId = "faq-panel-" + idx;
      var btnId = "faq-btn-" + idx;

      return (
        '<div class="faq-item' + openClass + '">' +
        '<button type="button" class="faq-trigger" id="' + btnId + '" aria-expanded="' + expanded + '" aria-controls="' + panelId + '">' +
        "<span>" + App.escapeHtml(item.q) + "</span>" +
        '<span data-lucide="chevron-down"></span>' +
        "</button>" +
        '<div class="faq-panel" id="' + panelId + '" role="region" aria-labelledby="' + btnId + '">' +
        '<div class="faq-panel__inner"><p class="faq-panel__content">' + App.escapeHtml(item.a) + "</p></div>" +
        "</div>" +
        "</div>"
      );
    }).join("");

    var triggers = list.querySelectorAll(".faq-trigger");
    for (var i = 0; i < triggers.length; i++) {
      triggers[i].addEventListener("click", function (e) {
        var btn = e.currentTarget;
        var parent = btn.closest(".faq-item");
        var isOpen = parent.classList.contains("is-open");
        parent.classList.toggle("is-open", !isOpen);
        btn.setAttribute("aria-expanded", !isOpen ? "true" : "false");
      });
    }

    if (global.lucide) global.lucide.createIcons(list);
  }

  function renderContactSection(config, t, lang) {
    var detailsRoot = document.getElementById("contact-details-root");
    var mapRoot = document.getElementById("contact-map-root");
    if (!detailsRoot || !config) return;

    var ct = (t && t.contact) || {};
    var isDemo = Boolean(config.demoMode);
    var addr = App.getLocalizedField(config.location, "address", lang) +
      (config.location.pinCode ? " - " + config.location.pinCode : "");
    var hours = App.getLocalizedField(config.contact, "hours", lang);

    var phoneHref = App.formatPhoneHref(config.contact && config.contact.phone);
    var waHref = App.formatWhatsappHref(
      config.contact && config.contact.whatsapp,
      config.contact && config.contact.whatsappPrefill
    );
    var mailHref = App.formatMailHref(config.contact && config.contact.email);
    var mapsHref = App.safeUrl(config.location && config.location.googleMapsUrl);
    var embedUrl = App.safeUrl(config.location && config.location.googleMapsEmbedUrl);

    var rowsHtml = [];
    rowsHtml.push(
      '<div class="contact-detail-row">' +
      '<div class="contact-detail-row__icon"><span data-lucide="map-pin"></span></div>' +
      '<div><span class="contact-detail-row__label">' + App.escapeHtml(ct.labelAddress || "Address") + '</span>' +
      '<span class="contact-detail-row__value">' + App.escapeHtml(addr) + "</span></div></div>"
    );
    rowsHtml.push(
      '<div class="contact-detail-row">' +
      '<div class="contact-detail-row__icon"><span data-lucide="clock"></span></div>' +
      '<div><span class="contact-detail-row__label">' + App.escapeHtml(ct.labelHours || "Operating Hours") + '</span>' +
      '<span class="contact-detail-row__value">' + App.escapeHtml(hours) + "</span></div></div>"
    );

    if (phoneHref) {
      rowsHtml.push(
        '<div class="contact-detail-row">' +
        '<div class="contact-detail-row__icon"><span data-lucide="phone"></span></div>' +
        '<div><span class="contact-detail-row__label">' + App.escapeHtml(ct.labelPhone || "Phone") + '</span>' +
        '<a class="contact-detail-row__value" href="' + App.escapeHtml(phoneHref) + '">' + App.escapeHtml(config.contact.phoneDisplay || config.contact.phone) + "</a></div></div>"
      );
    } else if (isDemo && config.contact && config.contact.demoSample) {
      rowsHtml.push(
        '<div class="contact-detail-row">' +
        '<div class="contact-detail-row__icon"><span data-lucide="phone"></span></div>' +
        '<div><span class="contact-detail-row__label">' + App.escapeHtml(ct.labelPhone || "Phone") + '</span>' +
        '<span class="contact-detail-row__value">' + App.escapeHtml(config.contact.demoSample.phoneDisplay) + "</span></div></div>"
      );
    }

    if (mailHref) {
      rowsHtml.push(
        '<div class="contact-detail-row">' +
        '<div class="contact-detail-row__icon"><span data-lucide="mail"></span></div>' +
        '<div><span class="contact-detail-row__label">' + App.escapeHtml(ct.labelEmail || "Email") + '</span>' +
        '<a class="contact-detail-row__value" href="' + App.escapeHtml(mailHref) + '">' + App.escapeHtml(config.contact.email) + "</a></div></div>"
      );
    } else if (isDemo && config.contact && config.contact.demoSample) {
      rowsHtml.push(
        '<div class="contact-detail-row">' +
        '<div class="contact-detail-row__icon"><span data-lucide="mail"></span></div>' +
        '<div><span class="contact-detail-row__label">' + App.escapeHtml(ct.labelEmail || "Email") + '</span>' +
        '<span class="contact-detail-row__value">' + App.escapeHtml(config.contact.demoSample.emailDisplay) + "</span></div></div>"
      );
    }

    var actionBtns = [];
    if (phoneHref) {
      actionBtns.push('<a class="btn btn--primary btn--sm" href="' + App.escapeHtml(phoneHref) + '"><span data-lucide="phone"></span><span>' + App.escapeHtml(ct.btnCall || "Call Pharmacy") + "</span></a>");
    }
    if (waHref) {
      actionBtns.push('<a class="btn btn--secondary btn--sm" href="' + App.escapeHtml(waHref) + '" target="_blank" rel="noopener noreferrer"><span data-lucide="message-circle"></span><span>' + App.escapeHtml(ct.btnWhatsapp || "WhatsApp") + "</span></a>");
    }
    if (mapsHref) {
      actionBtns.push('<a class="btn btn--secondary btn--sm" href="' + App.escapeHtml(mapsHref) + '" target="_blank" rel="noopener noreferrer"><span data-lucide="navigation"></span><span>' + App.escapeHtml(ct.btnDirections || "Directions") + "</span></a>");
    }
    if (mailHref) {
      actionBtns.push('<a class="btn btn--secondary btn--sm" href="' + App.escapeHtml(mailHref) + '"><span data-lucide="mail"></span><span>' + App.escapeHtml(ct.btnEmail || "Email") + "</span></a>");
    }

    var actionsOrNoticeHtml = actionBtns.length > 0
      ? '<div class="contact-actions-row">' + actionBtns.join("") + "</div>"
      : (isDemo
        ? '<div class="alert-box" style="margin-top:0.5rem;"><span data-lucide="info"></span><span>' + App.escapeHtml(ct.demoPlaceholderNotice || "") + "</span></div>"
        : "");

    detailsRoot.innerHTML =
      '<div><h3 class="contact-card__title">' + App.escapeHtml(config.pharmacy.name) + "</h3>" +
      '<div class="contact-details-list">' + rowsHtml.join("") + "</div></div>" +
      actionsOrNoticeHtml;

    if (global.lucide) global.lucide.createIcons(detailsRoot);

    if (mapRoot) {
      if (embedUrl) {
        mapRoot.innerHTML =
          '<iframe src="' + App.escapeHtml(embedUrl) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="' +
          App.escapeHtml(config.pharmacy.name + " location map") + '" allowfullscreen></iframe>';
      } else {
        mapRoot.innerHTML =
          '<div class="map-placeholder">' +
          '<div class="map-placeholder__icon"><span data-lucide="map-pin"></span></div>' +
          "<h3>" + App.escapeHtml(ct.mapDemoTitle || "Location Placeholder") + "</h3>" +
          "<p>" + App.escapeHtml(ct.mapDemoDesc || "") + "</p>" +
          "</div>";
        if (global.lucide) global.lucide.createIcons(mapRoot);
      }
    }
  }

  function renderPrintQrExtras(config) {
    var demoTag = document.getElementById("print-qr-demo-tag");
    if (demoTag && config) {
      demoTag.classList.toggle("is-hidden", !config.demoMode);
    }
    var cityLine = document.getElementById("print-qr-location");
    if (cityLine && config && config.location) {
      cityLine.textContent = config.location.city + ", " + config.location.state + " — " + config.pharmacy.tagline;
    }
    var devSpan = document.getElementById("print-qr-dev");
    if (devSpan && config && config.developer) {
      devSpan.textContent = config.developer.name;
    }
  }

  function initMobileDrawer() {
    var toggle = document.getElementById("mobile-menu-toggle");
    var drawer = document.getElementById("mobile-nav-drawer");
    if (!toggle || !drawer) return;

    function setOpen(open) {
      drawer.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
    }

    toggle.addEventListener("click", function () {
      var open = drawer.classList.contains("is-open");
      setOpen(!open);
    });

    var links = drawer.querySelectorAll("a");
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", function () {
        setOpen(false);
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawer.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  function initScrollUi() {
    var header = document.getElementById("site-header");
    var backBtn = document.getElementById("back-to-top");

    function onScroll() {
      var y = global.scrollY || global.pageYOffset || 0;
      if (header) header.classList.toggle("is-scrolled", y > 16);
      if (backBtn) backBtn.classList.toggle("is-visible", y > 420);
    }

    global.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (backBtn) {
      backBtn.addEventListener("click", function () {
        global.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // Active nav scroll-spy on index.html
    var navLinks = document.querySelectorAll(".primary-nav__link[data-section-id]");
    if (navLinks.length > 0 && "IntersectionObserver" in global) {
      var sectionMap = {};
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var id = entry.target.getAttribute("id");
            for (var i = 0; i < navLinks.length; i++) {
              navLinks[i].classList.toggle(
                "is-active",
                navLinks[i].getAttribute("data-section-id") === id
              );
            }
          }
        });
      }, { rootMargin: "-30% 0px -55% 0px" });

      for (var j = 0; j < navLinks.length; j++) {
        var sid = navLinks[j].getAttribute("data-section-id");
        if (sid && !sectionMap[sid]) {
          var target = document.getElementById(sid);
          if (target) {
            sectionMap[sid] = true;
            observer.observe(target);
          }
        }
      }
    }

    // Gentle section reveal
    var revealEls = document.querySelectorAll("[data-reveal]");
    if (revealEls.length > 0 && "IntersectionObserver" in global) {
      document.documentElement.classList.add("js-ready");

      function revealVisibleNow() {
        var vh = global.innerHeight || 800;
        for (var idx = 0; idx < revealEls.length; idx++) {
          var el = revealEls[idx];
          if (!el.classList.contains("is-pending")) continue;
          var rect = el.getBoundingClientRect();
          if (rect.top <= vh + 120) {
            el.classList.remove("is-pending");
            el.classList.add("is-revealed");
          }
        }
      }

      for (var r = 0; r < revealEls.length; r++) {
        revealEls[r].classList.add("is-pending");
      }
      revealVisibleNow();

      var revObserver = new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= (global.innerHeight || 800) + 120) {
            entry.target.classList.remove("is-pending");
            entry.target.classList.add("is-revealed");
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.01, rootMargin: "120px 0px 120px 0px" });
      for (var k = 0; k < revealEls.length; k++) {
        if (revealEls[k].classList.contains("is-pending")) {
          revObserver.observe(revealEls[k]);
        }
      }

      global.addEventListener("scroll", revealVisibleNow, { passive: true });
      global.addEventListener("hashchange", function () {
        setTimeout(revealVisibleNow, 50);
      });
    }
  }

  function renderAllDynamicSections() {
    if (!appConfig) return;
    var lang = Lang.getLanguage();
    var allT = Lang.getAllTranslations();
    var t = Lang.getDictionary();

    App.renderSharedChrome(appConfig, allT, lang);
    renderHeroSection(appConfig, lang);
    renderLicenceSection(appConfig, t, lang);
    renderPharmacistsSection(appConfig, t, lang);
    renderAboutSection(appConfig, lang);
    renderCategoriesSection(t);
    renderTransparencySection(t);
    renderFaqSection(t);
    renderContactSection(appConfig, t, lang);
    renderPrintQrExtras(appConfig);
  }

  function bootstrap() {
    initMobileDrawer();
    initScrollUi();
    Lang.initSwitcherButtons();
    Qr.bindQrButtons();

    if (global.lucide) {
      global.lucide.createIcons(document);
    }

    var isFullInventoryPage = document.body.getAttribute("data-page") === "medicines";

    Promise.all([App.loadConfig(), Lang.loadTranslations()])
      .then(function (results) {
        appConfig = results[0];
        App.applyThemeColors(appConfig);
        App.applySeoMetadata(appConfig);
        Lang.applyTranslationsToDom();
        renderAllDynamicSections();
        Qr.renderQrMounts(appConfig);
        return Inventory.initInventory(appConfig, { isFullPage: isFullInventoryPage });
      })
      .then(function () {
        if (global.lucide) global.lucide.createIcons(document);
      })
      .catch(function (err) {
        console.error("Bootstrap error:", err);
      });

    Lang.onChange(function () {
      renderAllDynamicSections();
      Inventory.refreshLanguage();
      if (global.lucide) global.lucide.createIcons(document);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);
