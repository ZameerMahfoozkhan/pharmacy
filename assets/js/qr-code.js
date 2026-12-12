/* ==========================================================================
   Aarogya Medicos by Zamify — High-Contrast QR Generator & PNG Export
   Uses vendored qrcode-generator (Kazuhiko Arase, MIT License)
   ========================================================================== */
(function (global) {
  "use strict";

  var App = global.PharmacyApp;
  var currentConfig = null;
  var currentQrUrl = "";

  function createQrMatrix(text) {
    if (typeof global.qrcode !== "function") {
      throw new Error("QR library not loaded");
    }
    var qr = global.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr;
  }

  function drawQrToCanvas(canvas, qr, sizePx, fgColor, bgColor) {
    var count = qr.getModuleCount();
    var quietModules = 4;
    var totalModules = count + quietModules * 2;
    var moduleSize = Math.floor(sizePx / totalModules);
    if (moduleSize < 2) moduleSize = 2;
    var exactSize = totalModules * moduleSize;

    canvas.width = exactSize;
    canvas.height = exactSize;

    var ctx = canvas.getContext("2d");
    ctx.fillStyle = bgColor || "#FFFFFF";
    ctx.fillRect(0, 0, exactSize, exactSize);

    ctx.fillStyle = fgColor || "#152D38";
    for (var row = 0; row < count; row++) {
      for (var col = 0; col < count; col++) {
        if (qr.isDark(row, col)) {
          ctx.fillRect(
            (col + quietModules) * moduleSize,
            (row + quietModules) * moduleSize,
            moduleSize,
            moduleSize
          );
        }
      }
    }
  }

  function renderQrMounts(config) {
    currentConfig = config;
    currentQrUrl = App.resolveCanonicalWebsiteUrl(config);

    var urlTargets = document.querySelectorAll("[data-qr-url-display]");
    for (var u = 0; u < urlTargets.length; u++) {
      urlTargets[u].textContent = currentQrUrl;
    }

    var mounts = document.querySelectorAll("[data-qr-mount]");
    if (mounts.length === 0) return;

    try {
      var qr = createQrMatrix(currentQrUrl);
      for (var i = 0; i < mounts.length; i++) {
        var mount = mounts[i];
        var targetSize = parseInt(mount.getAttribute("data-qr-size") || "400", 10);
        var canvas = document.createElement("canvas");
        canvas.setAttribute("role", "img");
        canvas.setAttribute(
          "aria-label",
          "QR code linking to " + currentQrUrl
        );
        drawQrToCanvas(canvas, qr, targetSize, "#11242D", "#FFFFFF");
        mount.innerHTML = "";
        mount.appendChild(canvas);
      }
    } catch (err) {
      console.error("Failed to generate QR code:", err);
    }
  }

  function downloadQrCardPng() {
    if (!currentQrUrl) return;
    try {
      var qr = createQrMatrix(currentQrUrl);
      var outCanvas = document.createElement("canvas");
      var width = 760;
      var height = 920;
      outCanvas.width = width;
      outCanvas.height = height;

      var ctx = outCanvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);

      // Clean healthcare border
      ctx.strokeStyle = "#125344";
      ctx.lineWidth = 8;
      ctx.strokeRect(20, 20, width - 40, height - 40);

      // Header accent bar
      ctx.fillStyle = "#087F70";
      ctx.fillRect(20, 20, width - 40, 16);

      // Pharmacy name
      var storeName = (currentConfig && currentConfig.pharmacy && currentConfig.pharmacy.name) || "Aarogya Medicos";
      var cityState = currentConfig && currentConfig.location
        ? currentConfig.location.city + ", " + currentConfig.location.state
        : "Ayodhya, Uttar Pradesh";

      ctx.fillStyle = "#152D38";
      ctx.textAlign = "center";
      ctx.font = "bold 38px 'Plus Jakarta Sans', Arial, sans-serif";
      ctx.fillText(storeName, width / 2, 102);

      ctx.fillStyle = "#087F70";
      ctx.font = "600 22px Inter, Arial, sans-serif";
      ctx.fillText(cityState, width / 2, 140);

      // QR Canvas
      var qrCanvas = document.createElement("canvas");
      drawQrToCanvas(qrCanvas, qr, 540, "#0E222B", "#FFFFFF");
      var qrX = Math.round((width - qrCanvas.width) / 2);
      var qrY = 178;
      ctx.drawImage(qrCanvas, qrX, qrY);

      // Instructions & URL
      ctx.fillStyle = "#152D38";
      ctx.font = "600 22px Inter, Arial, sans-serif";
      ctx.fillText("Scan to view Drug Licence, Pharmacist & Stock Info", width / 2, qrY + qrCanvas.height + 52);

      ctx.fillStyle = "#4D615C";
      ctx.font = "500 18px Inter, Arial, sans-serif";
      var displayUrl = currentQrUrl.length > 56 ? currentQrUrl.slice(0, 53) + "..." : currentQrUrl;
      ctx.fillText(displayUrl, width / 2, qrY + qrCanvas.height + 92);

      ctx.fillStyle = "#60736E";
      ctx.font = "500 16px Inter, Arial, sans-serif";
      ctx.fillText("Powered by Zamify", width / 2, height - 48);

      var link = document.createElement("a");
      var slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      link.download = (slug || "pharmacy") + "-qr-code.png";
      link.href = outCanvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("QR PNG download error:", err);
    }
  }

  function bindQrButtons() {
    var downloadBtns = document.querySelectorAll("[data-qr-download]");
    for (var i = 0; i < downloadBtns.length; i++) {
      downloadBtns[i].addEventListener("click", downloadQrCardPng);
    }
    var printBtns = document.querySelectorAll("[data-qr-print-now]");
    for (var j = 0; j < printBtns.length; j++) {
      printBtns[j].addEventListener("click", function () {
        global.print();
      });
    }
  }

  global.PharmacyQr = {
    renderQrMounts: renderQrMounts,
    bindQrButtons: bindQrButtons,
    downloadQrCardPng: downloadQrCardPng
  };
})(window);
