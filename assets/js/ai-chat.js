/* Reatoz UI — Interactive AI Chat & Agent Workspace Demo (Strict CSP 'self') */
(function () {
  "use strict";

  function onReady(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  function copyText(text) {
    if (!text) return;
    var ok = function () {
      if (window.reatozNotify) window.reatozNotify("success", "Disalin ke clipboard.", "AI Chat Demo");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok).catch(function () {});
    }
  }

  onReady(function () {
    var streamEl = document.getElementById("rzChatStream");
    var formEl = document.getElementById("rzChatForm");
    var inputEl = document.getElementById("rzChatInput");
    var sendBtn = document.getElementById("rzChatSendBtn");
    var toolsToggle = document.getElementById("rzChatToolsToggle");
    var historyEl = document.querySelector("[data-chat-history]");
    var mobileHistoryEl = document.querySelector("[data-chat-mobile-history]");
    if (!streamEl || !formEl || !inputEl) return;

    var activeModel = "Reatoz Pro";
    var streamingTimer = null;

    var sessions = [
      {
        id: "audit",
        title: "Design System Audit",
        tag: "UI Architect",
        when: "2m lalu",
        messages: [
          {
            role: "user",
            when: "10:12",
            text: "Tolong buatkan contoh struktur 4 KPI Card Solar Sage Reatoz UI yang rapi di desktop dan otomatis menumpuk di mobile."
          },
          {
            role: "assistant",
            model: "UI Architect",
            when: "10:12",
            tools: [
              { name: "inspect_design_tokens", ms: "11 ms", detail: "Loaded 6 palettes (--rz-brand, --rz-surface, --rz-sage-grad) & .rz-bento-kpis breakpoints" },
              { name: "verify_mobile_grid", ms: "8 ms", detail: "4 cols (>=1200px) → 2 cols (576-1199px) → 1 col (<576px), zero horizontal overflow" }
            ],
            text: "Berikut komposisi **4 KPI Card Solar Sage** yang mengikuti pilar *Rapi & Proporsional* Reatoz UI. Kartu keempat memakai varian `.rz-kpi-card--featured` untuk sorotan metrik utama:",
            codeLang: "html",
            code: '<section class="rz-bento-kpis">\n  <div class="rz-kpi-card">\n    <div><span class="rz-kpi-label">Requests today</span><span class="rz-kpi-num">14,860</span></div>\n  </div>\n  <div class="rz-kpi-card">\n    <div><span class="rz-kpi-label">Active users</span><span class="rz-kpi-num">1,284</span></div>\n  </div>\n  <div class="rz-kpi-card">\n    <div><span class="rz-kpi-label">Avg latency</span><span class="rz-kpi-num">16 ms</span></div>\n  </div>\n  <div class="rz-kpi-card rz-kpi-card--featured">\n    <div><span class="rz-kpi-label">Live status</span><span class="rz-kpi-num">99.98%</span></div>\n  </div>\n</section>'
          }
        ]
      },
      {
        id: "sheet",
        title: "Mobile Bottom Sheet UX",
        tag: "Reatoz Pro",
        when: "18m lalu",
        messages: [
          {
            role: "user",
            when: "09:54",
            text: "Bagaimana cara memicu Mobile Bottom Sheet swipeable Reatoz UI dari tombol biasa?"
          },
          {
            role: "assistant",
            model: "Reatoz Pro",
            when: "09:54",
            tools: [
              { name: "read_sheet_api", ms: "9 ms", detail: "Matched data-rz-sheet-open, data-rz-sheet-close & window.reatozSheet" }
            ],
            text: "Cukup tambahkan atribut `data-rz-sheet-open=\"idSheet\"` pada tombol pemicu. Komponen `.rz-sheet` otomatis menangani gestur tarik ke bawah, tombol `Esc`, dan padding `safe-area-inset-bottom` di iOS/Android:",
            codeLang: "html",
            code: '<button class="btn rz-btn-sage" data-rz-sheet-open="mySheet">Buka Aksi ↑</button>\n\n<div class="rz-sheet rz-sheet--sm" id="mySheet" role="dialog" aria-modal="true" hidden>\n  <div class="rz-sheet-backdrop"></div>\n  <div class="rz-sheet-panel">\n    <div class="rz-sheet-handle-bar"><span class="rz-sheet-handle"></span></div>\n    <div class="rz-sheet-body">Konten ramah sentuhan ibu jari.</div>\n  </div>\n</div>'
          }
        ]
      },
      {
        id: "threads",
        title: "Threads Launch Copy",
        tag: "Reatoz Fast",
        when: "1j lalu",
        messages: [
          {
            role: "user",
            when: "09:10",
            text: "Tulis hook singkat untuk posting peluncuran Reatoz UI v0.2 di Threads."
          },
          {
            role: "assistant",
            model: "Reatoz Fast",
            when: "09:10",
            tools: [
              { name: "analyze_product_highlights", ms: "14 ms", detail: "Six Pillars, 6 Dashboard Categories, Starter Kit ZIP, AI Chat Workspace, Live Props Playground" }
            ],
            text: "Ini 2 opsi hook ringkas & punchy untuk Threads:\n\n1) \"Bosen UI dashboard yang berat & penuh CDN? Kenalin **Reatoz UI** — open UI/UX library Web & Mobile dengan 6 palet warna, 6 kategori dashboard, AI Chat workspace, dan Starter Kit 1-klik unduh di ui.reatoz.com.\"\n\n2) \"Dari 3-Pill Floating Rail di desktop sampai Swipeable Bottom Sheet di mobile — semua siap dipakai gratis di **Reatoz UI** (ui.reatoz.com).\""
          }
        ]
      },
      {
        id: "iot",
        title: "Home Assistant Flow",
        tag: "Reatoz Pro",
        when: "3j lalu",
        messages: [
          {
            role: "user",
            when: "07:20",
            text: "Rekomendasikan otomasi hemat energi untuk dashboard Home Assistant saat produksi panel surya > 3 kW."
          },
          {
            role: "assistant",
            model: "Reatoz Pro",
            when: "07:20",
            tools: [
              { name: "query_solar_telemetry", ms: "16 ms", detail: "Peak 3.4 kW @ 12:00 · Battery 88% · AC Eco 420 W" }
            ],
            text: "Saat surplus surya melebihi 3.0 kW dan baterai rumah di atas 85%, aktifkan **Eco Harvest Routine**: nyalakan pemanas air, turunkan target AC Living Room ke 23.0 °C (mode quiet), dan tunda penyiraman taman hingga pukul 17:00 agar konsumsi grid tetap mendekati 0%."
          }
        ]
      }
    ];

    var activeSessionId = "audit";

    function currentSession() {
      for (var i = 0; i < sessions.length; i++) {
        if (sessions[i].id === activeSessionId) return sessions[i];
      }
      return sessions[0];
    }

    function nowClock() {
      var d = new Date();
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }

    function renderHistory() {
      if (historyEl) {
        historyEl.innerHTML = "";
        sessions.forEach(function (s) {
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "rz-chat-session" + (s.id === activeSessionId ? " is-active" : "");
          btn.innerHTML =
            '<div class="d-flex align-items-center justify-content-between gap-2 w-100">' +
            '<strong class="text-truncate"></strong><small class="rz-mono-sub flex-none"></small></div>' +
            '<span class="text-body-secondary small text-truncate d-block"></span>';
          btn.querySelector("strong").textContent = s.title;
          btn.querySelector("small").textContent = s.when;
          btn.querySelector("span").textContent = s.tag + " · " + s.messages.length + " pesan";
          btn.addEventListener("click", function () {
            activeSessionId = s.id;
            renderHistory();
            renderMessages();
          });
          historyEl.appendChild(btn);
        });
      }
      if (mobileHistoryEl) {
        mobileHistoryEl.innerHTML = "";
        sessions.forEach(function (s) {
          var item = document.createElement("button");
          item.type = "button";
          item.className = "rz-sheet-item";
          item.innerHTML =
            '<span class="rz-sheet-item-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-12.6 7.4L3.5 20.5l1.6-4.9A8.4 8.4 0 1 1 21 11.5Z"/></svg></span>' +
            '<span class="rz-sheet-item-meta"><strong></strong><small></small></span>' +
            '<span class="rz-sheet-item-trail">→</span>';
          item.querySelector("strong").textContent = s.title;
          item.querySelector("small").textContent = s.tag + " · " + s.when;
          item.addEventListener("click", function () {
            activeSessionId = s.id;
            renderHistory();
            renderMessages();
            if (window.reatozSheet) window.reatozSheet.close();
          });
          mobileHistoryEl.appendChild(item);
        });
      }
    }

    function appendTextFormatted(container, text) {
      var lines = String(text || "").split("\n");
      lines.forEach(function (line, idx) {
        if (idx > 0) container.appendChild(document.createElement("br"));
        // Safe lightweight inline **bold**, *italic* & `code` formatter using DOM nodes (zero innerHTML injection)
        var parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
        parts.forEach(function (part) {
          if (part.indexOf("**") === 0 && part.lastIndexOf("**") === part.length - 2 && part.length > 4) {
            var st = document.createElement("strong");
            st.textContent = part.slice(2, -2);
            container.appendChild(st);
          } else if (part.indexOf("*") === 0 && part.lastIndexOf("*") === part.length - 1 && part.length > 2) {
            var em = document.createElement("em");
            em.textContent = part.slice(1, -1);
            container.appendChild(em);
          } else if (part.indexOf("`") === 0 && part.lastIndexOf("`") === part.length - 1 && part.length > 2) {
            var cd = document.createElement("code");
            cd.textContent = part.slice(1, -1);
            container.appendChild(cd);
          } else {
            container.appendChild(document.createTextNode(part));
          }
        });
      });
    }

    function buildMessageNode(msg) {
      var wrap = document.createElement("article");
      wrap.className = "rz-chat-msg " + (msg.role === "user" ? "rz-chat-msg--user" : "rz-chat-msg--ai");

      if (msg.role === "user") {
        var bubble = document.createElement("div");
        bubble.className = "rz-chat-bubble-user";
        appendTextFormatted(bubble, msg.text);
        var meta = document.createElement("div");
        meta.className = "rz-chat-meta text-end";
        meta.textContent = "Anda · " + (msg.when || nowClock());
        wrap.appendChild(bubble);
        wrap.appendChild(meta);
        return wrap;
      }

      var row = document.createElement("div");
      row.className = "d-flex align-items-start gap-2";

      var avatar = document.createElement("span");
      avatar.className = "rz-avatar rz-avatar--sm flex-none mt-1";
      avatar.textContent = "RZ";

      var body = document.createElement("div");
      body.className = "rz-chat-bubble-ai flex-grow-1 min-w-0";

      var head = document.createElement("div");
      head.className = "d-flex align-items-center gap-2 mb-2 flex-wrap";
      var modelBadge = document.createElement("span");
      modelBadge.className = "badge rz-badge-soft";
      modelBadge.textContent = msg.model || activeModel;
      var timeSpan = document.createElement("span");
      timeSpan.className = "rz-mono-sub";
      timeSpan.textContent = msg.when || nowClock();
      head.appendChild(modelBadge);
      head.appendChild(timeSpan);
      body.appendChild(head);

      if (msg.tools && msg.tools.length) {
        var toolsWrap = document.createElement("div");
        toolsWrap.className = "d-flex flex-column gap-1 mb-2";
        msg.tools.forEach(function (tool) {
          var det = document.createElement("details");
          det.className = "rz-tool-card";
          var sum = document.createElement("summary");
          sum.innerHTML =
            '<span class="rz-status-dot"></span>' +
            '<span class="font-monospace small fw-semibold flex-grow-1 text-truncate"></span>' +
            '<span class="badge text-bg-success" style="font-size:0.64rem;">OK</span>' +
            '<span class="rz-mono-sub"></span>';
          sum.querySelector(".font-monospace").textContent = tool.name;
          sum.querySelector(".rz-mono-sub").textContent = tool.ms;
          var detailP = document.createElement("div");
          detailP.className = "rz-tool-card-body";
          detailP.textContent = tool.detail;
          det.appendChild(sum);
          det.appendChild(detailP);
          toolsWrap.appendChild(det);
        });
        body.appendChild(toolsWrap);
      }

      var textDiv = document.createElement("div");
      textDiv.className = "rz-chat-text";
      appendTextFormatted(textDiv, msg.text);
      body.appendChild(textDiv);

      if (msg.code) {
        var codeBox = document.createElement("div");
        codeBox.className = "rz-chat-code mt-2";
        var codeHead = document.createElement("div");
        codeHead.className = "rz-chat-code-head";
        var lang = document.createElement("span");
        lang.className = "rz-mono-sub text-uppercase";
        lang.textContent = msg.codeLang || "code";
        var copyCodeBtn = document.createElement("button");
        copyCodeBtn.type = "button";
        copyCodeBtn.className = "btn btn-outline-secondary btn-sm py-0 px-2";
        copyCodeBtn.style.fontSize = "0.72rem";
        copyCodeBtn.textContent = "Salin Kode";
        copyCodeBtn.addEventListener("click", function () { copyText(msg.code); });
        codeHead.appendChild(lang);
        codeHead.appendChild(copyCodeBtn);
        var pre = document.createElement("pre");
        pre.className = "rz-code mb-0 border-0 rounded-0";
        pre.textContent = msg.code;
        codeBox.appendChild(codeHead);
        codeBox.appendChild(pre);
        body.appendChild(codeBox);
      }

      var actions = document.createElement("div");
      actions.className = "rz-chat-actions mt-2";
      var btnCopy = document.createElement("button");
      btnCopy.type = "button";
      btnCopy.className = "btn btn-link btn-sm p-0 text-body-secondary text-decoration-none";
      btnCopy.textContent = "Salin";
      btnCopy.addEventListener("click", function () {
        copyText(msg.text + (msg.code ? "\n\n" + msg.code : ""));
      });
      var btnGood = document.createElement("button");
      btnGood.type = "button";
      btnGood.className = "btn btn-link btn-sm p-0 text-body-secondary text-decoration-none";
      btnGood.textContent = "👍 Membantu";
      btnGood.addEventListener("click", function () {
        if (window.reatozNotify) window.reatozNotify("success", "Umpan balik positif tercatat (simulasi).", "AI Chat Demo");
      });
      actions.appendChild(btnCopy);
      actions.appendChild(btnGood);
      body.appendChild(actions);

      row.appendChild(avatar);
      row.appendChild(body);
      wrap.appendChild(row);
      return wrap;
    }

    function renderMessages() {
      var s = currentSession();
      streamEl.innerHTML = "";
      if (!s.messages.length) {
        var empty = document.createElement("div");
        empty.className = "text-center py-5 px-3 my-auto";
        empty.innerHTML =
          '<div class="rz-avatar mx-auto mb-3" style="width:52px;height:52px;font-size:1.1rem;">RZ</div>' +
          '<h2 class="h5 mb-1">Mulai Percakapan dengan Reatoz Agent</h2>' +
          '<p class="small text-body-secondary mb-0">Pilih salah satu prompt cepat di bawah atau ketik pertanyaan tentang UI/UX, kode HTML, atau desain responsif.</p>';
        streamEl.appendChild(empty);
        return;
      }
      s.messages.forEach(function (m) {
        streamEl.appendChild(buildMessageNode(m));
      });
      streamEl.scrollTop = streamEl.scrollHeight;
    }

    function generateSmartReply(promptText) {
      var low = promptText.toLowerCase();
      if (low.indexOf("kpi") !== -1 || low.indexOf("solar") !== -1 || low.indexOf("kartu") !== -1) {
        return {
          tools: [
            { name: "inspect_bento_tokens", ms: "10 ms", detail: "Matched .rz-bento-kpis & .rz-kpi-card--featured tokens" }
          ],
          text: "Ini template **Kartu KPI Solar Sage** dengan kontras tinggi dan angka `tabular-nums` agar sejajar sempurna saat nilai berubah:",
          codeLang: "html",
          code: '<div class="rz-kpi-card rz-kpi-card--featured">\n  <div class="min-w-0">\n    <span class="rz-kpi-label">Starter Kit Downloads</span>\n    <span class="rz-kpi-num">1,420+</span>\n  </div>\n</div>'
        };
      }
      if (low.indexOf("kontras") !== -1 || low.indexOf("dark") !== -1 || low.indexOf("akses") !== -1) {
        return {
          tools: [
            { name: "audit_wcag_contrast", ms: "14 ms", detail: "Checked 6 palettes in Light & Dark: AA/AAA >= 7.2:1 on body text" },
            { name: "check_focus_rings", ms: "7 ms", detail: "Verified :focus-visible outlines on buttons, switches & rail items" }
          ],
          text: "Hasil audit cepat **Dark Mode & Aksesibilitas Reatoz UI**:\n- Teks utama (`#f1f5f3` di atas `#141b18`) mencapai rasio kontras **14.8:1 (AAA)**.\n- Fokus keyboard memakai `:focus-visible` lembut tanpa glow berlebihan.\n- Saran: gunakan `.rz-badge-soft` untuk lencana informatif agar tidak menyilaukan mata pada mode gelap."
        };
      }
      if (low.indexOf("threads") !== -1 || low.indexOf("caption") !== -1 || low.indexOf("promosi") !== -1) {
        return {
          tools: [
            { name: "draft_social_copy", ms: "12 ms", detail: "Optimized for Threads (< 420 chars, clear CTA -> ui.reatoz.com)" }
          ],
          text: "Siap posting di **Threads**:\n\n\"Baru merilis **Reatoz UI v0.2** — perpustakaan UI/UX Web & Mobile berbasis *Six Pillars* (Rapi, Cepat, Elegan, Informatif, Proporsional, Profesional). Sudah ada 6 kategori dashboard, AI Chat workspace, Live Props Playground, dan Starter Kit ZIP siap pakai. Coba langsung di https://ui.reatoz.com 🚀\""
        };
      }
      if (low.indexOf("bottom sheet") !== -1 || low.indexOf("mobile") !== -1 || low.indexOf("sheet") !== -1) {
        return {
          tools: [
            { name: "read_mobile_sheet_spec", ms: "9 ms", detail: "Touch target >= 52px, swipe threshold 80px, env(safe-area-inset-bottom)" }
          ],
          text: "Gunakan pola `.rz-sheet` untuk menu mobile yang ramah ibu jari tanpa perlu modal kecil yang sulit ditekan:",
          codeLang: "html",
          code: '<button class="btn btn-primary" data-rz-sheet-open="actionSheet">Buka Bottom Sheet</button>\n<div class="rz-sheet rz-sheet--sm" id="actionSheet" role="dialog" aria-modal="true" hidden>\n  <div class="rz-sheet-backdrop"></div>\n  <div class="rz-sheet-panel">\n    <div class="rz-sheet-handle-bar"><span class="rz-sheet-handle"></span></div>\n    <div class="rz-sheet-body">Pilih aksi cepat di sini.</div>\n  </div>\n</div>'
        };
      }
      return {
        tools: [
          { name: "query_reatoz_knowledge", ms: "15 ms", detail: "Matched Six Pillars design system, tokens & responsive layout specs" }
        ],
        text: "Pertanyaan bagus! Berdasarkan prinsip **Six Pillars Reatoz UI** (*Rapi, Cepat, Elegan, Informatif, Proporsional, Profesional*), untuk topik **\"" + promptText + "\"** saya menyarankan memakai grid bento adaptif (`.rz-bento-row`), token warna semantik (`var(--rz-brand)`), dan komponen interaktif tanpa ketergantungan CDN agar responsif di Web maupun Mobile."
      };
    }

    function sendPrompt(text) {
      var clean = (text || "").trim();
      if (!clean) return;
      if (streamingTimer) {
        clearInterval(streamingTimer);
        streamingTimer = null;
      }

      var sess = currentSession();
      if (!sess.messages.length) {
        sess.title = clean.length > 26 ? clean.slice(0, 26) + "…" : clean;
        sess.when = "Baru saja";
      }
      sess.messages.push({ role: "user", when: nowClock(), text: clean });
      renderHistory();
      renderMessages();

      inputEl.value = "";
      inputEl.style.height = "auto";
      sendBtn.disabled = true;

      var reply = generateSmartReply(clean);
      var showTools = toolsToggle ? toolsToggle.checked : true;
      var aiMsg = {
        role: "assistant",
        model: activeModel,
        when: nowClock(),
        tools: showTools ? reply.tools : [],
        text: "",
        codeLang: reply.codeLang || "",
        code: ""
      };
      sess.messages.push(aiMsg);

      // Show animated typing placeholder
      var node = buildMessageNode(aiMsg);
      var textTarget = node.querySelector(".rz-chat-text");
      textTarget.innerHTML = '<span class="rz-typing-dots"><span></span><span></span><span></span></span>';
      streamEl.appendChild(node);
      streamEl.scrollTop = streamEl.scrollHeight;

      var words = reply.text.split(" ");
      var wi = 0;
      setTimeout(function () {
        streamingTimer = setInterval(function () {
          wi = Math.min(words.length, wi + 3);
          aiMsg.text = words.slice(0, wi).join(" ");
          textTarget.innerHTML = "";
          appendTextFormatted(textTarget, aiMsg.text);
          streamEl.scrollTop = streamEl.scrollHeight;
          if (wi >= words.length) {
            clearInterval(streamingTimer);
            streamingTimer = null;
            aiMsg.code = reply.code || "";
            renderMessages();
            renderHistory();
            sendBtn.disabled = false;
            inputEl.focus();
          }
        }, 42);
      }, 360);
    }

    formEl.addEventListener("submit", function (ev) {
      ev.preventDefault();
      sendPrompt(inputEl.value);
    });

    inputEl.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        sendPrompt(inputEl.value);
      }
    });
    inputEl.addEventListener("input", function () {
      inputEl.style.height = "auto";
      inputEl.style.height = Math.min(130, inputEl.scrollHeight) + "px";
    });

    document.querySelectorAll("[data-chat-prompt]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        sendPrompt(btn.getAttribute("data-chat-prompt"));
      });
    });

    document.querySelectorAll("[data-chat-model]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeModel = btn.getAttribute("data-chat-model") || "Reatoz Pro";
        document.querySelectorAll("[data-chat-model]").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-pressed", on ? "true" : "false");
        });
        if (window.reatozNotify) window.reatozNotify("info", "Model aktif: " + activeModel, "AI Chat Demo");
      });
    });

    document.querySelectorAll("[data-chat-new]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = "chat-" + Date.now();
        sessions.unshift({ id: id, title: "Percakapan Baru", tag: activeModel, when: "Baru saja", messages: [] });
        activeSessionId = id;
        renderHistory();
        renderMessages();
        inputEl.focus();
      });
    });

    document.querySelectorAll("[data-chat-clear]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var s = currentSession();
        s.messages = [];
        renderMessages();
        renderHistory();
      });
    });

    document.querySelectorAll("[data-chat-attach]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (window.reatozNotify) window.reatozNotify("info", "Simulasi lampiran: konteks design tokens Reatoz UI siap disertakan.", "AI Chat Demo");
      });
    });

    renderHistory();
    renderMessages();
  });
})();
