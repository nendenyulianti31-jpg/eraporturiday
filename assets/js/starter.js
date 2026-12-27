/* Reatoz UI Starter Kit — Offline Dashboard, Home IoT & Auth Interactivity */
(function () {
  "use strict";
  function onReady(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }
  onReady(function () {
    // Live Toast triggers
    document.querySelectorAll("[data-starter-notify]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var kind = btn.getAttribute("data-starter-notify") || "success";
        var msg = btn.getAttribute("data-starter-msg") || "Aksi Reatoz UI Starter berhasil dijalankan.";
        if (window.reatozNotify) window.reatozNotify(kind, msg, "Reatoz UI Starter");
      });
    });

    // Interactive Table Status Filter (AI Agent / general table)
    var filterBtns = document.querySelectorAll("[data-starter-filter]");
    var rows = document.querySelectorAll("[data-starter-row]");
    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var status = btn.getAttribute("data-starter-filter") || "all";
        filterBtns.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
        rows.forEach(function (tr) {
          var rowStatus = tr.getAttribute("data-starter-row") || "";
          tr.hidden = status !== "all" && rowStatus !== status;
        });
      });
    });

    // Interactive Home Assistant Smart Device Switches (when Home Assistant template is chosen)
    var haToggles = Array.prototype.slice.call(document.querySelectorAll("[data-ha-toggle]"));
    var haCountEl = document.querySelector("[data-ha-active-count]");
    if (haToggles.length) {
      var syncHa = function () {
        if (!haCountEl) return;
        var on = haToggles.filter(function (el) { return el.checked; }).length;
        haCountEl.textContent = (20 + on) + " / 32";
      };
      haToggles.forEach(function (sw) {
        sw.addEventListener("change", function () {
          var id = sw.getAttribute("data-ha-toggle");
          var name = sw.getAttribute("data-ha-name") || "Device";
          var badge = document.querySelector('[data-ha-status-for="' + id + '"]');
          if (badge) {
            var onLabel = badge.getAttribute("data-ha-on-label") || "Active";
            badge.textContent = sw.checked ? onLabel : "Off";
            badge.className = "badge " + (sw.checked ? "text-bg-success" : "text-bg-secondary");
          }
          syncHa();
          if (window.reatozNotify) {
            window.reatozNotify(sw.checked ? "success" : "info", name + (sw.checked ? " diaktifkan." : " dimatikan."), "Home Assistant Starter");
          }
        });
      });
    }

    // Offline Login Form Demo (login.html)
    var loginForm = document.getElementById("rzStarterLoginForm");
    if (loginForm) {
      var pwToggle = document.getElementById("rzStarterPwToggle");
      var pwInput = document.getElementById("rzStarterPassword");
      if (pwToggle && pwInput) {
        pwToggle.addEventListener("click", function () {
          var show = pwInput.type === "password";
          pwInput.type = show ? "text" : "password";
          pwToggle.textContent = show ? "Sembunyikan" : "Lihat";
        });
      }
      loginForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (window.reatozNotify) window.reatozNotify("success", "Login starter berhasil (simulasi). Mengarahkan ke dashboard…", "Reatoz UI Starter");
        setTimeout(function () { window.location.href = "index.html"; }, 650);
      });
    }

    // Command Palette (Cmd/Ctrl + K)
    var overlay = document.getElementById("rzStarterCmdOverlay");
    var input = document.getElementById("rzStarterCmdInput");
    var list = document.getElementById("rzStarterCmdResults");
    if (overlay && input && list) {
      var items = [
        { type: "Page", title: "Dashboard Starter (index.html)", sub: "Bento KPI, 24h wave SVG, semi-circular gauge & table", href: "index.html" },
        { type: "Page", title: "AI Chat Workspace (ai-chat.html)", sub: "Streaming chat, collapsible tool-call cards & copyable code", href: "ai-chat.html" },
        { type: "Page", title: "Split-Screen Login (login.html)", sub: "Halaman sign-in elegan siap integrasi backend Anda", href: "login.html" },
        { type: "Action", title: "Appearance & Theme Studio", sub: "Ganti Light/Dark, 6 palet warna, label rail & pola sidebar", action: "theme" },
        { type: "Mobile", title: "Buka Mobile Bottom Sheet", sub: "Panel geser bawah ramah ibu jari", action: "sheet" },
        { type: "Docs", title: "Reatoz UI Online Library", sub: "Buka dokumentasi lengkap di ui.reatoz.com", href: "https://ui.reatoz.com" }
      ];
      var close = function () { overlay.hidden = true; document.documentElement.classList.remove("search-open"); };
      var render = function (q) {
        var needle = (q || "").trim().toLowerCase();
        list.innerHTML = "";
        items.filter(function (it) {
          return !needle || it.title.toLowerCase().indexOf(needle) !== -1 || it.sub.toLowerCase().indexOf(needle) !== -1;
        }).forEach(function (it) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.className = "rz-search-result";
          a.href = it.href || "#";
          a.innerHTML = '<span class="rz-search-type"></span><span class="rz-search-body"><strong></strong><small></small></span>';
          a.querySelector(".rz-search-type").textContent = it.type;
          a.querySelector("strong").textContent = it.title;
          a.querySelector("small").textContent = it.sub;
          a.addEventListener("click", function (ev) {
            if (it.action === "theme") {
              ev.preventDefault(); close();
              var b = document.querySelector("[data-theme-dialog-open]"); if (b) b.click();
            } else if (it.action === "sheet") {
              ev.preventDefault(); close();
              if (window.reatozSheet) window.reatozSheet.open("rzStarterSheet");
            } else { close(); }
          });
          li.appendChild(a);
          list.appendChild(li);
        });
      };
      var open = function () { overlay.hidden = false; document.documentElement.classList.add("search-open"); input.value = ""; render(""); input.focus(); };
      document.querySelectorAll("[data-starter-cmd-open]").forEach(function (b) { b.addEventListener("click", open); });
      document.querySelectorAll("[data-starter-cmd-close]").forEach(function (b) { b.addEventListener("click", close); });
      overlay.addEventListener("click", function (ev) { if (ev.target === overlay) close(); });
      input.addEventListener("input", function () { render(input.value); });
      document.addEventListener("keydown", function (ev) {
        if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); if (overlay.hidden) open(); else close(); }
        else if (ev.key === "Escape" && !overlay.hidden) close();
      });
    }
  });
})();
