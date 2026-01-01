// Lightweight "modern" UX enhancements: search, toolbar, toasts, shortcuts, undo, SW register
(function () {
  // quick helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const when = (sel, cb) =>
    document.addEventListener("click", (e) => {
      const t = e.target.closest(sel);
      if (t) cb(e, t);
    });

  // Insert CSS
  const css = `
    #modernToolbar{ display:flex; gap:8px; align-items:center; padding:8px; background:rgba(255,255,255,0.9); border-radius:10px; box-shadow:0 8px 28px rgba(0,0,0,0.08); margin-bottom:10px; }
    #modernToolbar input{ padding:8px 12px; border-radius:8px; border:1px solid rgba(0,0,0,0.06); min-width:180px; font-size:13px }
    #modernToolbar .btn{ padding:8px 10px; border-radius:8px; border:0; cursor:pointer; font-size:13px }
    #modernToolbar .muted{ color:var(--muted); font-size:13px }
    .card.compact{ padding:8px; gap:8px }
    .card.compact .thumb{ width:48px; height:48px }
    #toastContainer{ position:fixed; right:18px; bottom:18px; display:flex; flex-direction:column; gap:8px; z-index:9999 }
    .toast{ background:linear-gradient(180deg,#fff,#fffef8); padding:10px 12px; border-radius:10px; box-shadow:0 10px 30px rgba(0,0,0,0.10); min-width:180px; display:flex; justify-content:space-between; gap:8px; align-items:center; font-size:13px }
    .toast .undo{ background:transparent; border:0; color:var(--brand-2); cursor:pointer; font-weight:700 }
    #modernSearchCount{ font-size:13px; color:var(--muted) }
    @media (max-width:720px){ #modernToolbar{ flex-wrap:wrap } }
    `;
  const s = document.createElement("style");
  s.textContent = css;
  document.head.appendChild(s);

  // Create toolbar
  function buildToolbar() {
    const toolbar = document.createElement("div");
    toolbar.id = "modernToolbar";
    toolbar.innerHTML = `
        <input id="modernSearch" placeholder="ค้นหาเมนู / พิซซ่า, สปาเก็ตตี้..." aria-label="ค้นหาเมนู" />
        <div id="modernSearchCount" class="muted"> </div>
        <button class="btn" id="compactToggle" title="โหมดกะทัดรัด">🔎 Compact</button>
        <button class="btn" id="dinnerQuick" title="สลับโหมดดินเนอร์">🌙/☀️</button>
        <div style="margin-left:auto" class="muted">กด "/" เพื่อค้นหา · "r" จองโต๊ะ · "c" ตะกร้า</div>
      `;
    const container = document.querySelector(".menu-wrap") || document.body;
    container.prepend(toolbar);
    return toolbar;
  }
  const toolbar = buildToolbar();

  // Toast system
  const toastContainer = document.createElement("div");
  toastContainer.id = "toastContainer";
  document.body.appendChild(toastContainer);
  function showToast(text, { undo } = {}) {
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `<div>${text}</div><div></div>`;
    const actions = t.querySelector("div:last-child");
    if (undo) {
      const btn = document.createElement("button");
      btn.className = "undo";
      btn.textContent = "ยกเลิก";
      btn.addEventListener("click", () => {
        try {
          undo();
        } catch (e) {}
        toastContainer.removeChild(t);
      });
      actions.appendChild(btn);
    }
    toastContainer.appendChild(t);
    setTimeout(() => {
      try {
        t.style.opacity = 0;
        t.style.transform = "translateY(6px)";
      } catch (e) {}
    }, 3000);
    setTimeout(() => {
      try {
        toastContainer.removeChild(t);
      } catch (e) {}
    }, 3600);
  }

  // Live filter
  const searchInput = $("#modernSearch");
  const searchCount = $("#modernSearchCount");
  function filterCards(q) {
    q = (q || "").trim().toLowerCase();
    const cards = $$(".card");
    let shown = 0;
    cards.forEach((c) => {
      const text = (c.dataset.name || c.textContent || "").toLowerCase();
      const ok = !q || text.includes(q);
      c.style.display = ok ? "" : "none";
      if (ok) shown++;
    });
    searchCount.textContent = q ? `${shown} รายการ` : "";
  }
  searchInput.addEventListener("input", (e) => filterCards(e.target.value));
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.target.value = "";
      filterCards("");
    }
  });

  // keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement.tagName.toLowerCase();
    if (tag === "input" || tag === "textarea") {
      // allow normal typing
      if (e.key === "Escape") document.activeElement.blur();
      return;
    }
    if (e.key === "/") {
      e.preventDefault();
      searchInput.focus();
      return;
    }
    if (e.key.toLowerCase() === "d") {
      $("#dinnerToggle")?.click();
      $("#dinnerQuick").classList.add("active");
      return;
    }
    if (e.key.toLowerCase() === "r") {
      $("#resName")?.focus();
      return;
    }
    if (e.key.toLowerCase() === "c") {
      $("#checkoutBtn")?.focus();
      return;
    }
    if (e.key.toLowerCase() === "u") {
      // undo last toast? Not tracked globally - just focus
      const top = toastContainer.lastElementChild;
      if (top) top.querySelector(".undo")?.click();
    }
  });

  // compact mode toggle
  $("#compactToggle").addEventListener("click", () => {
    document.body.classList.toggle("compact-cards");
    $$(".card").forEach((c) => c.classList.toggle("compact"));
    const on = document.body.classList.contains("compact-cards");
    $("#compactToggle").textContent = on ? "🔎 Compact ✓" : "🔎 Compact";
  });

  // quick dinner toggle button mirrors main
  $("#dinnerQuick").addEventListener("click", () =>
    $("#dinnerToggle")?.click()
  );

  // intercept card clicks to add to cart (friendly UX)
  when(".card", (ev, card) => {
    // if user clicked a control inside card (like cancel), ignore
    if (ev.target.closest("button")) return;
    const name =
      card.dataset.name ||
      card.querySelector("h3")?.textContent?.trim() ||
      "เมนู";
    const price = Number(
      card.dataset.price ||
        card.querySelector(".price")?.textContent?.replace(/[^\d\.]/g, "") ||
        0
    );
    if (typeof window.addToCart === "function") {
      try {
        window.addToCart(name.trim(), price);
        // undo will remove one qty of this item (if present)
        const undo = () => {
          try {
            const idx = (window.cart || []).findIndex(
              (i) => i.name === name.trim()
            );
            if (idx > -1 && typeof window.changeQty === "function")
              window.changeQty(idx, -1);
          } catch (e) {}
        };
        showToast(`${name} ถูกเพิ่มลงตะกร้า`, { undo });
      } catch (e) {
        showToast("เกิดข้อผิดพลาด ไม่สามารถเพิ่มได้");
      }
    } else {
      // fallback: animate card so user sees click
      card.style.transform = "translateY(-6px) scale(1.01)";
      setTimeout(() => (card.style.transform = ""), 180);
      showToast("คลิกเมนู — ระบบตะกร้าพร้อมใช้งานเมื่อโหลดสคริปท์หลัก");
    }
  });

  // optional: register service worker if present for offline/hi‑perf
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!reg) {
          navigator.serviceWorker
            .register("/sw.js")
            .then(() => console.log("SW registered"))
            .catch(() => {
              /*no sw*/
            });
        }
      })
      .catch(() => {
        /*ignore*/
      });
  }

  // expose small API for other scripts
  window.__modernUX = {
    showToast,
    filterCards,
  };

  // expose initial search state from URL q param
  try {
    const q = new URL(location.href).searchParams.get("q");
    if (q) {
      searchInput.value = q;
      filterCards(q);
    }
  } catch (e) {}

  // announce ready
  console.info("Modern UX loaded — toolbar, search, toasts, shortcuts");
})();
