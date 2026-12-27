(function () {
  "use strict";

  function onReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  // Toasts replace inline flash banners so results never push the page down.
  var toastOptions = {
    closeButton: true,
    progressBar: true,
    newestOnTop: true,
    preventDuplicates: true,
    positionClass: "toast-bottom-right",
    timeOut: 6000,
    extendedTimeOut: 2500,
    showDuration: 200,
    hideDuration: 200
  };

  function toastKind(type) {
    switch (type) {
      case "success": return "success";
      case "warning": return "warning";
      case "error":
      case "danger": return "error";
      default: return "info";
    }
  }

  // escapeHTML keeps server messages literal: toastr inserts the body as HTML,
  // and error text can contain file names or command output with markup.
  function escapeHTML(text) {
    var holder = document.createElement("div");
    holder.textContent = text;
    return holder.innerHTML.replace(/\n/g, "<br>");
  }

  // notify shows a toast via toastr, or drops a self-removing alert when the
  // vendored scripts are missing (the public landing layout).
  function notify(type, message, title) {
    if (!message) return;
    var kind = toastKind(type);
    if (window.toastr && window.jQuery) {
      var options = Object.assign({}, window.toastr.options, toastOptions);
      // Long or multi-line errors stay until dismissed: they usually contain
      // host command output that the operator needs to read.
      if (kind === "error" && (message.length > 140 || message.indexOf("\n") !== -1)) {
        options.timeOut = 0;
        options.extendedTimeOut = 0;
        options.progressBar = false;
      } else if (kind === "error") {
        options.timeOut = 9000;
      }
      window.toastr.options = options;
      window.toastr[kind](escapeHTML(message), title);
      return;
    }
    var box = document.createElement("div");
    box.className = "alert alert--" + kind;
    box.setAttribute("role", "status");
    box.textContent = message;
    var host = document.querySelector(".rz-content") || document.body;
    host.insertBefore(box, host.firstChild);
    window.setTimeout(function () { box.remove(); }, 8000);
  }

  // confirmAction resolves true when the operator accepts the prompt.
  function confirmAction(form) {
    var message = form.getAttribute("data-confirm") || "Are you sure?";
    var confirmText = form.getAttribute("data-confirm-ok") || "Yes, continue";
    if (!window.Swal) {
      return Promise.resolve(window.confirm(message));
    }
    return window.Swal.fire({
      text: message,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: "Cancel",
      reverseButtons: true,
      focusCancel: true,
      buttonsStyling: false,
      customClass: {
        confirmButton: "btn btn-danger",
        cancelButton: "btn btn-outline-secondary",
        popup: "rz-swal"
      }
    }).then(function (result) { return Boolean(result.isConfirmed); });
  }

  window.reatozNotify = notify;
  window.reatozConfirm = confirmAction;

  onReady(function () {
    // A page can carry several toast sources: the flash partial plus inline
    // error payloads emitted with the "toast" partial.
    var pending = document.querySelectorAll("[data-flash] [data-flash-type]");
    Array.prototype.forEach.call(pending, function (item, index) {
      window.setTimeout(function () {
        notify(item.getAttribute("data-flash-type"), item.getAttribute("data-flash-message"));
      }, index * 120);
    });

    document.querySelectorAll("[data-dismiss]").forEach(function (button) {
      button.addEventListener("click", function () {
        var alert = button.closest(".alert");
        if (alert) alert.remove();
      });
    });

    // Mini sidebar colours: picking a colour marks it as a custom value.
    document.querySelectorAll('input[type="color"][name^="rail_color_"]').forEach(function (input) {
      input.addEventListener("input", function () {
        var box = document.getElementById("rail-color-custom-" + input.name.slice("rail_color_".length));
        if (box) box.checked = true;
      });
    });

    document.querySelectorAll("form[data-confirm]").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        if (form.dataset.confirmed === "1") return;
        event.preventDefault();
        if (form.dataset.confirming === "1") return;
        form.dataset.confirming = "1";
        confirmAction(form).then(function (confirmed) {
          form.dataset.confirming = "";
          if (!confirmed) return;
          form.dataset.confirmed = "1";
          if (typeof form.requestSubmit === "function") {
            form.requestSubmit();
          } else {
            form.submit();
          }
        });
      });
    });

    document.querySelectorAll("[data-toggle-password]").forEach(function (button) {
      button.addEventListener("click", function () {
        var group = button.closest(".input-group");
        var input = group ? group.querySelector("input") : null;
        if (!input) return;
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        button.textContent = show ? "Hide" : "Show";
      });
    });

    // The console opens the appearance dialog; the auth and landing pages keep
    // the sun/moon toggle.
    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!window.reatozTheme) return;
        var next = window.reatozTheme.current() === "dark" ? "light" : "dark";
        window.reatozTheme.set(next);
        button.setAttribute("aria-label",
          next === "dark" ? "Switch to light theme" : "Switch to dark theme");
      });
    });

    function markThemeOptions(selector, attribute, value) {
      document.querySelectorAll(selector).forEach(function (button) {
        var active = button.getAttribute(attribute) === value;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function syncThemeOptions() {
      if (window.reatozTheme) {
        markThemeOptions("[data-theme-choice]", "data-theme-choice", window.reatozTheme.current());
      }
      if (window.reatozPalette) {
        markThemeOptions("[data-palette-value]", "data-palette-value", window.reatozPalette.current());
      }
      if (window.reatozSidebar) {
        markThemeOptions("[data-sidebar-theme-value]", "data-sidebar-theme-value", window.reatozSidebar.current());
        markThemeOptions("[data-sidebar-pattern-value]", "data-sidebar-pattern-value", window.reatozSidebar.currentPattern());
      }
      if (window.reatozRailLabels) {
        markThemeOptions("[data-rail-labels-value]", "data-rail-labels-value", window.reatozRailLabels.current());
      }
    }

    document.querySelectorAll("[data-theme-choice]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!window.reatozTheme) return;
        window.reatozTheme.set(button.getAttribute("data-theme-choice"));
      });
    });

    document.querySelectorAll("[data-palette-value]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!window.reatozPalette) return;
        window.reatozPalette.set(button.getAttribute("data-palette-value"));
      });
    });

    document.querySelectorAll("[data-sidebar-theme-value]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!window.reatozSidebar) return;
        window.reatozSidebar.set(button.getAttribute("data-sidebar-theme-value"));
      });
    });

    document.querySelectorAll("[data-sidebar-pattern-value]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!window.reatozSidebar) return;
        window.reatozSidebar.setPattern(button.getAttribute("data-sidebar-pattern-value"));
      });
    });

    document.querySelectorAll("[data-rail-labels-value]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!window.reatozRailLabels) return;
        window.reatozRailLabels.set(button.getAttribute("data-rail-labels-value"));
      });
    });

    syncThemeOptions();
    window.addEventListener("themechange", syncThemeOptions);
    window.addEventListener("palettechange", syncThemeOptions);
    window.addEventListener("sidebarthemechange", syncThemeOptions);
    window.addEventListener("sidebarpatternchange", syncThemeOptions);
    window.addEventListener("raillabelschange", syncThemeOptions);

    var themeDialog = document.getElementById("theme-dialog");
    if (themeDialog) {
      // The auth and landing pages have no console sidebar.
      if (!document.getElementById("sidebar")) {
        themeDialog.querySelectorAll("[data-theme-dialog-sidebar]").forEach(function (section) {
          section.hidden = true;
        });
      }

      document.querySelectorAll("[data-theme-dialog-open]").forEach(function (button) {
        button.addEventListener("click", function () {
          syncThemeOptions();
          if (typeof themeDialog.showModal === "function") {
            themeDialog.showModal();
          } else {
            themeDialog.setAttribute("open", "");
          }
        });
      });

      themeDialog.addEventListener("click", function (event) {
        if (event.target !== themeDialog) return;
        themeDialog.close();
      });
    }


    // File inputs that submit their form immediately after a selection.
    document.querySelectorAll("input[type=file][data-auto-submit]").forEach(function (input) {
      input.addEventListener("change", function () {
        if (input.files && input.files.length > 0 && input.form) {
          input.form.submit();
        }
      });
    });

    // Bulk selection on list pages.
    var checkAll = document.querySelector("[data-check-all]");
    var bulkForm = document.querySelector("[data-bulk-form]");
    if (checkAll && bulkForm) {
      // Row checkboxes live in the table but are associated with the form
      // through the form="bulk-users" attribute.
      var boxes = Array.prototype.slice.call(document.querySelectorAll('input[name="ids"]'));
      var counter = bulkForm.querySelector("[data-bulk-count]");
      var updateBulk = function () {
        var selected = boxes.filter(function (box) { return box.checked; }).length;
        if (counter) {
          counter.textContent = selected + " selected";
        }
        if (checkAll) {
          checkAll.checked = selected > 0 && selected === boxes.length;
        }
      };
      checkAll.addEventListener("change", function () {
        boxes.forEach(function (box) { box.checked = checkAll.checked; });
        updateBulk();
      });
      boxes.forEach(function (box) { box.addEventListener("change", updateBulk); });
      updateBulk();
    }

    // Command palette.
    var search = document.querySelector("[data-search]");
    if (search) {
      var overlay = search.querySelector("[data-search-overlay]");
      var input = search.querySelector("[data-search-input]");
      var results = search.querySelector("[data-search-results]");
      var hint = search.querySelector("[data-search-hint]");
      // The topbar uses backdrop-filter, which turns it into the containing
      // block for fixed children. Moving the dialog to <body> lets it cover
      // the whole viewport instead of just the topbar strip.
      if (overlay && overlay.parentElement !== document.body) {
        document.body.appendChild(overlay);
      }
      var timer = null;
      var active = -1;

      var close = function () {
        overlay.hidden = true;
        document.documentElement.classList.remove("search-open");
      };
      var open = function () {
        overlay.hidden = false;
        document.documentElement.classList.add("search-open");
        input.value = "";
        results.innerHTML = "";
        hint.textContent = "Type at least two characters.";
        input.focus();
      };
      var render = function (items) {
        results.innerHTML = "";
        active = -1;
        if (!items.length) {
          hint.textContent = "No matches.";
          return;
        }
        hint.textContent = "";
        items.forEach(function (item) {
          var li = document.createElement("li");
          var link = document.createElement("a");
          link.href = item.url;
          link.className = "rz-search-result";
          var type = document.createElement("span");
          type.className = "rz-search-type";
          type.textContent = item.type;
          var body = document.createElement("span");
          body.className = "rz-search-body";
          var title = document.createElement("strong");
          title.textContent = item.title;
          var subtitle = document.createElement("small");
          subtitle.textContent = item.subtitle || "";
          body.appendChild(title);
          if (item.subtitle) body.appendChild(subtitle);
          link.appendChild(type);
          link.appendChild(body);
          li.appendChild(link);
          results.appendChild(li);
        });
      };

      var run = function () {
        var query = input.value.trim();
        if (query.length < 2) {
          results.innerHTML = "";
          hint.textContent = "Type at least two characters.";
          return;
        }
        fetch("/backend/search?q=" + encodeURIComponent(query), { headers: { Accept: "application/json" } })
          .then(function (response) { return response.ok ? response.json() : { data: [] }; })
          .then(function (payload) { render(payload.data || []); })
          .catch(function () { hint.textContent = "Search failed."; });
      };

      document.querySelectorAll("[data-search-open]").forEach(function (button) {
        button.addEventListener("click", open);
      });
      document.querySelectorAll("[data-search-close]").forEach(function (button) {
        button.addEventListener("click", close);
      });
      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) close();
      });
      input.addEventListener("input", function () {
        window.clearTimeout(timer);
        timer = window.setTimeout(run, 220);
      });
      input.addEventListener("keydown", function (event) {
        var links = Array.prototype.slice.call(results.querySelectorAll("a"));
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (!links.length) return;
          active = event.key === "ArrowDown"
            ? Math.min(active + 1, links.length - 1)
            : Math.max(active - 1, 0);
          links.forEach(function (link, index) { link.classList.toggle("is-active", index === active); });
          links[active].scrollIntoView({ block: "nearest" });
        } else if (event.key === "Enter") {
          var target = links[active] || links[0];
          if (target) {
            event.preventDefault();
            window.location.href = target.getAttribute("href");
          }
        }
      });
      document.addEventListener("keydown", function (event) {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          if (overlay.hidden) open(); else close();
        } else if (event.key === "Escape" && !overlay.hidden) {
          close();
        }
      });
    }

    document.querySelectorAll("[data-back]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.history.back();
      });
    });

    // Collapsible sidebar folders (dens-ui SidebarFolder) with state persistence.
    var navFolders = document.querySelectorAll("[data-nav-folder]");
    if (navFolders.length) {
      var folderStorageKey = "rz_nav_folders";
      var savedFolders = {};
      try {
        var rawFolders = window.localStorage.getItem(folderStorageKey);
        if (rawFolders) savedFolders = JSON.parse(rawFolders) || {};
      } catch (e) { savedFolders = {}; }

      var persistFolders = function () {
        try {
          window.localStorage.setItem(folderStorageKey, JSON.stringify(savedFolders));
        } catch (e) {}
      };

      var setFolderState = function (folder, open) {
        folder.classList.toggle("is-open", open);
        var toggle = folder.querySelector(".rz-nav-folder-toggle");
        if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
      };

      var mainNav = navFolders[0].closest(".rz-nav");
      if (mainNav) mainNav.classList.add("rz-nav--no-anim");

      navFolders.forEach(function (folder) {
        var key = folder.getAttribute("data-nav-folder");
        var hasActive = folder.classList.contains("has-active") || Boolean(folder.querySelector(".nav-link.active"));
        if (hasActive) folder.classList.add("has-active");
        var open = hasActive
          ? true
          : (key && Object.prototype.hasOwnProperty.call(savedFolders, key)
              ? Boolean(savedFolders[key])
              : folder.classList.contains("is-open"));
        setFolderState(folder, open);

        var toggle = folder.querySelector(".rz-nav-folder-toggle");
        if (toggle) {
          toggle.addEventListener("click", function () {
            var next = !folder.classList.contains("is-open");
            setFolderState(folder, next);
            if (key) {
              savedFolders[key] = next;
              persistFolders();
            }
          });
        }
      });

      if (mainNav) {
        void mainNav.offsetHeight;
        mainNav.classList.remove("rz-nav--no-anim");
        var activeLink = mainNav.querySelector(".nav-link.active");
        if (activeLink && typeof activeLink.scrollIntoView === "function") {
          activeLink.scrollIntoView({ block: "nearest" });
        }
      }
    }

    // Rail flyout hover-intent + tablet/touch 1-tap toggle (prevents long-press context menu).
    var railGroups = document.querySelectorAll(".rz-rail-group");
    if (railGroups.length) {
      var flyoutTimer = null;
      var openGroup = null;
      var lastPointerType = "mouse";

      var isTouchDevice = function () {
        return (window.matchMedia && (window.matchMedia("(hover: none)").matches || window.matchMedia("(pointer: coarse)").matches)) ||
          ("ontouchstart" in window && navigator.maxTouchPoints > 0);
      };

      var closeAllFlyouts = function () {
        if (flyoutTimer) {
          window.clearTimeout(flyoutTimer);
          flyoutTimer = null;
        }
        railGroups.forEach(function (g) { g.classList.remove("is-flyout-open"); });
        if (document.activeElement && document.activeElement.closest && document.activeElement.closest(".rz-rail-group")) {
          try { document.activeElement.blur(); } catch (e) {}
        }
        openGroup = null;
      };

      var openFlyout = function (group) {
        if (flyoutTimer) {
          window.clearTimeout(flyoutTimer);
          flyoutTimer = null;
        }
        if (openGroup && openGroup !== group) openGroup.classList.remove("is-flyout-open");
        var flyout = group.querySelector(":scope > .rz-rail-flyout");
        if (!flyout) return;
        group.classList.add("is-flyout-open");
        openGroup = group;

        // Clamp vertically inside viewport so tall flyouts never overflow the bottom edge.
        flyout.style.top = "";
        flyout.style.bottom = "";
        var rect = flyout.getBoundingClientRect();
        var vh = window.innerHeight || document.documentElement.clientHeight;
        if (rect.bottom > vh - 12) {
          var shift = rect.bottom - (vh - 12);
          var baseTop = parseFloat(window.getComputedStyle(flyout).top) || -6;
          flyout.style.top = (baseTop - shift) + "px";
          flyout.style.bottom = "auto";
        }
        var rectAfter = flyout.getBoundingClientRect();
        if (rectAfter.top < 12) {
          var currentTop = parseFloat(window.getComputedStyle(flyout).top) || -6;
          flyout.style.top = (currentTop + (12 - rectAfter.top)) + "px";
        }
      };

      var scheduleClose = function () {
        if (flyoutTimer) window.clearTimeout(flyoutTimer);
        flyoutTimer = window.setTimeout(closeAllFlyouts, 260);
      };

      railGroups.forEach(function (group) {
        if (!group.querySelector(":scope > .rz-rail-flyout")) return;
        var trigger = group.querySelector(":scope > .rz-rail-item");

        group.addEventListener("pointerdown", function (ev) {
          lastPointerType = ev.pointerType || "mouse";
        });
        group.addEventListener("mouseenter", function () {
          if (lastPointerType === "touch") return;
          openFlyout(group);
        });
        group.addEventListener("mouseleave", function () {
          if (lastPointerType === "touch") return;
          scheduleClose();
        });
        group.addEventListener("focusin", function () {
          if (lastPointerType === "touch") return;
          openFlyout(group);
        });
        group.addEventListener("focusout", function (ev) {
          if (lastPointerType === "touch") return;
          if (!group.contains(ev.relatedTarget)) scheduleClose();
        });

        if (trigger) {
          trigger.addEventListener("contextmenu", function (ev) {
            if (lastPointerType === "touch" || isTouchDevice()) {
              ev.preventDefault();
              openFlyout(group);
            }
          });
          trigger.addEventListener("click", function (ev) {
            if (lastPointerType === "touch" || isTouchDevice()) {
              ev.preventDefault();
              if (openGroup === group) closeAllFlyouts();
              else openFlyout(group);
            }
          });
        }
      });

      document.addEventListener("pointerdown", function (ev) {
        if (openGroup && !ev.target.closest(".rz-rail-group")) closeAllFlyouts();
      });
      document.addEventListener("click", function (ev) {
        if (openGroup && !ev.target.closest(".rz-rail-group")) closeAllFlyouts();
      });
      document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && openGroup) closeAllFlyouts();
      });
    }

    // Mobile drawer collapsible accordion: opening one group collapses siblings.
    var mobileGroups = document.querySelectorAll(".rz-sidebar .rz-nav-group");
    if (mobileGroups.length) {
      mobileGroups.forEach(function (det) {
        det.addEventListener("toggle", function () {
          if (!det.open) return;
          mobileGroups.forEach(function (other) {
            if (other !== det && other.open) other.removeAttribute("open");
          });
        });
      });
    }

    // Horizontal scrollable sub-navigation pill with left/right caret buttons.
    document.querySelectorAll("nav.rz-subnav").forEach(function (nav) {
      if (nav.parentElement && nav.parentElement.classList.contains("rz-subnav-wrap")) return;

      var wrap = document.createElement("div");
      wrap.className = "rz-subnav-wrap";
      nav.parentNode.insertBefore(wrap, nav);
      wrap.appendChild(nav);

      var makeArrow = function (dir, label, pathD) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rz-subnav-arrow rz-subnav-arrow--" + dir;
        btn.setAttribute("aria-label", label);
        btn.setAttribute("title", label);
        btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + pathD + '"/></svg>';
        return btn;
      };

      var prevBtn = makeArrow("left", "Scroll left", "m15 18-6-6 6-6");
      var nextBtn = makeArrow("right", "Scroll right", "m9 18 6-6-6-6");
      wrap.appendChild(prevBtn);
      wrap.appendChild(nextBtn);

      var updateArrows = function () {
        var maxScroll = nav.scrollWidth - nav.clientWidth;
        var canLeft = nav.scrollLeft > 4;
        var canRight = maxScroll - nav.scrollLeft > 4;
        wrap.classList.toggle("can-scroll-left", canLeft);
        wrap.classList.toggle("can-scroll-right", canRight);
      };

      var scrollByStep = function (dir) {
        var step = Math.max(160, Math.round(nav.clientWidth * 0.65));
        nav.scrollBy({ left: dir * step, behavior: "smooth" });
      };

      prevBtn.addEventListener("click", function () { scrollByStep(-1); });
      nextBtn.addEventListener("click", function () { scrollByStep(1); });
      nav.addEventListener("scroll", updateArrows, { passive: true });
      window.addEventListener("resize", updateArrows, { passive: true });
      window.addEventListener("raillabelschange", function () {
        window.requestAnimationFrame(updateArrows);
      });
      if (typeof window.ResizeObserver === "function") {
        var ro = new window.ResizeObserver(updateArrows);
        ro.observe(wrap);
        ro.observe(nav);
      }

      var activeItem = nav.querySelector("a.is-active");
      if (activeItem) {
        var targetLeft = activeItem.offsetLeft - Math.max(0, (nav.clientWidth - activeItem.offsetWidth) / 2);
        nav.scrollLeft = Math.max(0, targetLeft);
      }
      updateArrows();
    });

    // Persistent Always-Fullscreen mode + PWA standalone install helper.
    (function initFullscreenAndPwa() {
      var FS_KEY = "rz_auto_fullscreen";
      var deferredPrompt = null;
      var resumePill = null;
      var armListenerActive = false;

      function isStandalonePwa() {
        return (window.matchMedia && (
          window.matchMedia("(display-mode: standalone)").matches ||
          window.matchMedia("(display-mode: fullscreen)").matches
        )) || window.navigator.standalone === true;
      }

      function isFullscreenNow() {
        return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      }

      function readAuto() {
        try { return window.localStorage.getItem(FS_KEY) === "1"; } catch (e) { return false; }
      }

      function writeAuto(on) {
        try { window.localStorage.setItem(FS_KEY, on ? "1" : "0"); } catch (e) {}
      }

      function enterFs() {
        var el = document.documentElement;
        var fn = el.requestFullscreen || el.webkitRequestFullscreen;
        if (!fn) return Promise.resolve();
        try {
          var p = fn.call(el);
          return p && typeof p.catch === "function" ? p.catch(function () {}) : Promise.resolve();
        } catch (e) {
          return Promise.resolve();
        }
      }

      function exitFs() {
        var fn = document.exitFullscreen || document.webkitExitFullscreen;
        if (!fn || !isFullscreenNow()) return Promise.resolve();
        try {
          var p = fn.call(document);
          return p && typeof p.catch === "function" ? p.catch(function () {}) : Promise.resolve();
        } catch (e) {
          return Promise.resolve();
        }
      }

      function removePill() {
        if (resumePill && resumePill.parentNode) resumePill.parentNode.removeChild(resumePill);
        resumePill = null;
      }

      function syncUi() {
        var inFs = isFullscreenNow();
        var autoOn = readAuto();
        document.querySelectorAll("[data-rz-fullscreen]").forEach(function (btn) {
          btn.setAttribute("aria-pressed", inFs ? "true" : "false");
          btn.setAttribute("title", inFs ? "Exit fullscreen" : (autoOn ? "Fullscreen (Always fullscreen: On)" : "Fullscreen"));
        });
        document.querySelectorAll("[data-auto-fullscreen-value]").forEach(function (btn) {
          var isTrue = btn.getAttribute("data-auto-fullscreen-value") === "true";
          var active = isTrue === autoOn;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
        if (inFs || !autoOn || isStandalonePwa()) {
          removePill();
        }
      }

      function onFirstGesture(ev) {
        armListenerActive = false;
        document.removeEventListener("pointerdown", onFirstGesture, true);
        if (ev && ev.target && ev.target.closest && ev.target.closest("[data-fs-disable]")) {
          return;
        }
        if (readAuto() && !isFullscreenNow() && !isStandalonePwa()) {
          enterFs().then(syncUi);
        }
      }

      function armAutoResume() {
        if (!readAuto() || isFullscreenNow() || isStandalonePwa()) return;
        if (!resumePill) {
          resumePill = document.createElement("div");
          resumePill.className = "rz-fs-pill";
          resumePill.innerHTML =
            '<button type="button" class="rz-fs-pill-btn" data-fs-resume>' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>' +
              '<span>Resume fullscreen</span>' +
            '</button>' +
            '<button type="button" class="rz-fs-pill-close" data-fs-disable title="Disable always fullscreen" aria-label="Disable always fullscreen">&times;</button>';
          resumePill.addEventListener("click", function (ev) {
            if (ev.target.closest("[data-fs-disable]")) {
              ev.stopPropagation();
              setAuto(false, true);
            } else {
              enterFs().then(syncUi);
            }
          });
          document.body.appendChild(resumePill);
        }
        if (!armListenerActive) {
          armListenerActive = true;
          document.addEventListener("pointerdown", onFirstGesture, true);
        }
      }

      function setAuto(on, applyNow) {
        writeAuto(Boolean(on));
        if (applyNow) {
          if (on) enterFs().then(syncUi);
          else exitFs().then(syncUi);
        } else {
          syncUi();
        }
      }

      function toggle() {
        if (isFullscreenNow()) setAuto(false, true);
        else setAuto(true, true);
      }

      function promptInstall() {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () {
          deferredPrompt = null;
          var installBtn = document.getElementById("rzPwaInstallBtn");
          if (installBtn) installBtn.hidden = true;
        }).catch(function () {});
      }

      document.querySelectorAll("[data-rz-fullscreen]").forEach(function (btn) {
        btn.addEventListener("click", function () { toggle(); });
      });

      document.querySelectorAll("[data-auto-fullscreen-value]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          setAuto(btn.getAttribute("data-auto-fullscreen-value") === "true", true);
        });
      });

      document.querySelectorAll("[data-rz-install-pwa]").forEach(function (btn) {
        btn.addEventListener("click", function () { promptInstall(); });
      });

      window.addEventListener("beforeinstallprompt", function (ev) {
        ev.preventDefault();
        deferredPrompt = ev;
        var installBtn = document.getElementById("rzPwaInstallBtn");
        if (installBtn) installBtn.hidden = false;
      });

      window.addEventListener("appinstalled", function () {
        deferredPrompt = null;
        var installBtn = document.getElementById("rzPwaInstallBtn");
        if (installBtn) installBtn.hidden = true;
      });

      document.addEventListener("fullscreenchange", syncUi);
      document.addEventListener("webkitfullscreenchange", syncUi);

      window.reatozFullscreen = {
        toggle: toggle,
        setAuto: setAuto,
        isAuto: readAuto,
        promptInstall: promptInstall
      };

      syncUi();
      if (readAuto() && !isFullscreenNow() && !isStandalonePwa()) {
        armAutoResume();
      }
    })();

    // Live vertical digital clock + timezone on the desktop rail.
    (function initRailClock() {
      var clocks = document.querySelectorAll("[data-rail-clock]");
      if (!clocks.length) return;

      var ianaShortMap = {
        "Asia/Jakarta": "WIB",
        "Asia/Pontianak": "WIB",
        "Asia/Makassar": "WITA",
        "Asia/Ujung_Pandang": "WITA",
        "Asia/Jayapura": "WIT",
        "Asia/Tokyo": "JST",
        "Asia/Singapore": "SGT",
        "Asia/Kuala_Lumpur": "MYT",
        "UTC": "UTC",
        "Etc/UTC": "UTC"
      };

      var pad = function (n) { return n < 10 ? "0" + n : String(n); };

      var resolveZone = function (rawTz) {
        var tz = (rawTz || "").trim();
        if (!tz || tz.toLowerCase() === "local") {
          try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
          } catch (e) {
            return "";
          }
        }
        return tz;
      };

      var formatSnapshot = function (now, rawTz, serverAbbr) {
        var tz = resolveZone(rawTz);
        var hh = pad(now.getHours());
        var mm = pad(now.getMinutes());
        var ss = pad(now.getSeconds());
        var abbr = serverAbbr || "";
        var fullDate = "";

        try {
          var opts = { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false };
          if (tz) opts.timeZone = tz;
          var parts = new Intl.DateTimeFormat("en-GB", opts).formatToParts(now);
          parts.forEach(function (p) {
            if (p.type === "hour") hh = p.value === "24" ? "00" : p.value;
            else if (p.type === "minute") mm = p.value;
            else if (p.type === "second") ss = p.value;
          });

          if (tz && ianaShortMap[tz]) {
            abbr = ianaShortMap[tz];
          } else if (!abbr || !rawTz || rawTz.toLowerCase() === "local") {
            var tzOpts = { timeZoneName: "short" };
            if (tz) tzOpts.timeZone = tz;
            var tzParts = new Intl.DateTimeFormat("en-US", tzOpts).formatToParts(now);
            tzParts.forEach(function (p) {
              if (p.type === "timeZoneName" && p.value) abbr = p.value.replace(/^GMT/, "UTC");
            });
          }

          var dateOpts = { weekday: "short", day: "2-digit", month: "short", year: "numeric" };
          if (tz) dateOpts.timeZone = tz;
          fullDate = new Intl.DateTimeFormat("en-GB", dateOpts).format(now);
        } catch (e) {
          if (!abbr) abbr = "LOC";
        }

        if (!abbr) abbr = "LOC";
        var labelTz = tz || "Local";
        return {
          hh: hh,
          mm: mm,
          ss: ss,
          abbr: abbr,
          tooltip: (fullDate ? fullDate + " · " : "") + hh + ":" + mm + ":" + ss + " " + abbr + " (" + labelTz + ")"
        };
      };

      var updateAll = function () {
        var now = new Date();
        clocks.forEach(function (el) {
          var snap = formatSnapshot(now, el.getAttribute("data-tz"), el.getAttribute("data-tz-abbr"));
          var hhEl = el.querySelector("[data-clock-hh]");
          var mmEl = el.querySelector("[data-clock-mm]");
          var ssEl = el.querySelector("[data-clock-ss]");
          var tzEl = el.querySelector("[data-clock-tz]");
          if (hhEl && hhEl.textContent !== snap.hh) hhEl.textContent = snap.hh;
          if (mmEl && mmEl.textContent !== snap.mm) mmEl.textContent = snap.mm;
          if (ssEl && ssEl.textContent !== snap.ss) ssEl.textContent = snap.ss;
          if (tzEl && tzEl.textContent !== snap.abbr) tzEl.textContent = snap.abbr;
          el.setAttribute("title", snap.tooltip);
          el.setAttribute("aria-label", "Jam digital " + snap.hh + ":" + snap.mm + " " + snap.abbr);
        });
      };

      updateAll();
      var msToNextSec = 1000 - (Date.now() % 1000);
      window.setTimeout(function () {
        updateAll();
        window.setInterval(updateAll, 1000);
      }, msToNextSec);
    })();

    // Reatoz UI Mobile Bottom Sheet (open, close, Esc, backdrop, swipe-down drag-to-dismiss).
    (function initBottomSheets() {
      var activeSheet = null;
      var lastTrigger = null;

      function resolveSheet(target) {
        if (!target) return null;
        if (typeof target === "string") return document.getElementById(target);
        return target;
      }

      function closeSheet(target) {
        var sheet = resolveSheet(target) || activeSheet;
        if (!sheet) return;
        var panel = sheet.querySelector(".rz-sheet-panel");
        if (panel) {
          panel.classList.remove("is-dragging");
          panel.style.transform = "";
        }
        sheet.classList.remove("is-open");
        sheet.setAttribute("aria-hidden", "true");
        if (activeSheet === sheet) activeSheet = null;
        if (!document.querySelector(".rz-sheet.is-open")) {
          document.documentElement.classList.remove("rz-sheet-open");
        }
        if (lastTrigger && typeof lastTrigger.focus === "function") {
          try { lastTrigger.focus(); } catch (e) {}
          lastTrigger = null;
        }
        window.dispatchEvent(new CustomEvent("reatoz:sheet:close", { detail: { id: sheet.id } }));
      }

      function openSheet(target, trigger) {
        var sheet = resolveSheet(target);
        if (!sheet) return;
        if (activeSheet && activeSheet !== sheet) closeSheet(activeSheet);
        lastTrigger = trigger || document.activeElement;
        sheet.removeAttribute("hidden");
        sheet.setAttribute("aria-hidden", "false");
        // Force reflow so transform transition always animates smoothly.
        void sheet.offsetHeight;
        sheet.classList.add("is-open");
        document.documentElement.classList.add("rz-sheet-open");
        activeSheet = sheet;
        var focusable = sheet.querySelector("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
        if (focusable) {
          window.setTimeout(function () {
            try { focusable.focus({ preventScroll: true }); } catch (e) {}
          }, 60);
        }
        window.dispatchEvent(new CustomEvent("reatoz:sheet:open", { detail: { id: sheet.id } }));
      }

      document.querySelectorAll("[data-rz-sheet-open]").forEach(function (btn) {
        btn.addEventListener("click", function (ev) {
          var id = btn.getAttribute("data-rz-sheet-open");
          if (!id) return;
          ev.preventDefault();
          openSheet(id, btn);
        });
      });

      document.querySelectorAll(".rz-sheet").forEach(function (sheet) {
        sheet.setAttribute("aria-hidden", sheet.classList.contains("is-open") ? "false" : "true");

        var backdrop = sheet.querySelector(".rz-sheet-backdrop");
        if (backdrop) {
          backdrop.addEventListener("click", function () { closeSheet(sheet); });
        }

        sheet.querySelectorAll("[data-rz-sheet-close]").forEach(function (btn) {
          btn.addEventListener("click", function () { closeSheet(sheet); });
        });

        // Swipe-down gesture on grab handle & sheet header for native mobile UX.
        var panel = sheet.querySelector(".rz-sheet-panel");
        var dragZones = sheet.querySelectorAll(".rz-sheet-handle-bar, .rz-sheet-header");
        if (panel && dragZones.length) {
          var dragging = false;
          var startY = 0;
          var deltaY = 0;

          var onPointerMove = function (ev) {
            if (!dragging) return;
            deltaY = Math.max(0, ev.clientY - startY);
            panel.style.transform = "translateY(" + deltaY + "px)";
          };

          var onPointerEnd = function () {
            if (!dragging) return;
            dragging = false;
            panel.classList.remove("is-dragging");
            document.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("pointerup", onPointerEnd);
            document.removeEventListener("pointercancel", onPointerEnd);

            var threshold = Math.min(120, Math.max(72, panel.offsetHeight * 0.25));
            if (deltaY > threshold) {
              closeSheet(sheet);
            } else {
              panel.style.transform = "";
            }
            deltaY = 0;
          };

          dragZones.forEach(function (zone) {
            zone.addEventListener("pointerdown", function (ev) {
              if (ev.target && ev.target.closest && ev.target.closest("button, a, input")) return;
              dragging = true;
              startY = ev.clientY;
              deltaY = 0;
              panel.classList.add("is-dragging");
              document.addEventListener("pointermove", onPointerMove, { passive: true });
              document.addEventListener("pointerup", onPointerEnd);
              document.addEventListener("pointercancel", onPointerEnd);
            });
          });
        }
      });

      document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && activeSheet) {
          closeSheet(activeSheet);
        }
      });

      window.reatozSheet = { open: openSheet, close: closeSheet };
      if (window.ReatozUI) {
        window.ReatozUI.sheet = window.reatozSheet;
      }
    })();
  });
})();
