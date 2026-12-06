/* 에드스파크 새 페이지 3종(칼럼·소책자·제휴 문의) 동작. 2026-12-06
   신청은 회사 슈퍼베이스 Edge Function(site-intake)으로만 보낸다. 화면에는 열쇠(키)를 두지 않는다. */
(function () {
  "use strict";
  var INTAKE = "https://dgnkwwnzxkwxkbaklrod.supabase.co/functions/v1/site-intake";
  var startedAt = Date.now();

  function readUtm() {
    try {
      var q = new URLSearchParams(location.search);
      var o = {};
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) {
        var v = q.get(k);
        if (v) o[k] = v.slice(0, 100);
      });
      if (Object.keys(o).length) {
        sessionStorage.setItem("p3_utm", JSON.stringify(o));
        return o;
      }
      return JSON.parse(sessionStorage.getItem("p3_utm") || "null");
    } catch (e) {
      return null;
    }
  }
  var UTM = readUtm();

  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  function okPhone(v) { return /^01[016789]\d{7,8}$/.test(digits(v)); }
  function okEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim()); }
  function formatPhone(el) {
    if (!el) return;
    el.addEventListener("input", function () {
      var d = digits(el.value).slice(0, 11);
      var cut = d.length === 10 ? 6 : 7;
      el.value = d.length > 7 ? d.slice(0, 3) + "-" + d.slice(3, cut) + "-" + d.slice(cut) : d.length > 3 ? d.slice(0, 3) + "-" + d.slice(3) : d;
    });
  }
  function setMsg(form, text, kind) {
    var m = form.querySelector(".p3-msg");
    if (!m) return;
    m.textContent = text;
    m.className = "p3-msg" + (kind ? " is-" + kind : "");
  }
  function mark(form, names) {
    form.querySelectorAll(".is-invalid").forEach(function (e) { e.classList.remove("is-invalid"); });
    (names || []).forEach(function (n) {
      var el = form.querySelector('[data-field="' + n + '"]');
      if (el) el.classList.add("is-invalid");
    });
    var first = form.querySelector(".is-invalid");
    if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function send(payload) {
    return fetch(INTAKE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { j.status = r.status; return j; });
    });
  }
  function showDone(form, receipt) {
    var wrap = form.closest("[data-form-wrap]");
    var done = wrap ? wrap.querySelector(".p3-done") : null;
    if (!done) return;
    done.querySelectorAll("[data-receipt]").forEach(function (e) { e.textContent = receipt; });
    setMsg(form, "", "");
    form.hidden = true;
    done.hidden = false;
    done.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function val(form, name) {
    var el = form.elements[name];
    return el ? String(el.value || "").trim() : "";
  }
  function checked(form, name) {
    var el = form.elements[name];
    return !!(el && el.checked);
  }

  /* 제휴 문의 */
  var pf = document.getElementById("partner-form");
  if (pf) {
    formatPhone(pf.elements.phone);
    var counter = pf.querySelector("[data-count]");
    pf.elements.proposal.addEventListener("input", function () {
      if (counter) counter.textContent = pf.elements.proposal.value.length;
    });
    pf.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var bad = [];
      var type = pf.querySelector('input[name="partnerType"]:checked');
      if (!val(pf, "company")) bad.push("company");
      if (!val(pf, "contactName")) bad.push("contactName");
      if (!okPhone(val(pf, "phone"))) bad.push("phone");
      if (!type) bad.push("partnerType");
      var plen = val(pf, "proposal").length;
      if (plen < 10 || plen > 1000) bad.push("proposal");
      if ((val(pf, "email") && !okEmail(val(pf, "email"))) || (checked(pf, "adEmail") && !val(pf, "email"))) bad.push("email");
      if (!checked(pf, "privacy")) bad.push("privacy");
      if (bad.length) {
        mark(pf, bad);
        setMsg(pf, bad.indexOf("proposal") >= 0 && bad.length === 1 ? "제안 내용은 10자 이상 1,000자 이하로 적어 주세요." : "빨간 칸을 확인해 주세요.", "error");
        return;
      }
      mark(pf, []);
      var btn = pf.querySelector('button[type="submit"]');
      btn.disabled = true;
      setMsg(pf, "보내는 중입니다…", "");
      send({
        kind: "partnership",
        company: val(pf, "company"),
        contactName: val(pf, "contactName"),
        phone: val(pf, "phone"),
        partnerType: type.value,
        proposal: pf.elements.proposal.value.trim(),
        email: val(pf, "email"),
        jobTitle: val(pf, "jobTitle"),
        homepage: val(pf, "homepage"),
        materialLink: val(pf, "materialLink"),
        privacy: true,
        adSms: checked(pf, "adSms"),
        adEmail: checked(pf, "adEmail"),
        website: val(pf, "website"),
        formStartedAt: startedAt,
        sourcePage: location.pathname,
        utm: UTM,
      }).then(function (res) {
        if (res.ok) {
          showDone(pf, res.receipt);
        } else {
          if (res.fields) mark(pf, res.fields);
          setMsg(pf, res.message || "잠시 뒤 다시 시도해 주세요.", "error");
          btn.disabled = false;
        }
      }).catch(function () {
        setMsg(pf, "인터넷 연결을 확인하고 다시 시도해 주세요. 급하시면 adspark@pfunds.kr 로 보내 주세요.", "error");
        btn.disabled = false;
      });
    });
  }

  /* 소책자 신청 */
  var bf = document.getElementById("booklet-form");
  if (bf) {
    formatPhone(bf.elements.phone);
    var emailRow = bf.querySelector("[data-email-row]");
    var adEmailBox = bf.elements.adEmail;
    if (adEmailBox && emailRow) {
      adEmailBox.addEventListener("change", function () { emailRow.hidden = !adEmailBox.checked; });
    }
    bf.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var bad = [];
      if (!okPhone(val(bf, "phone"))) bad.push("phone");
      if (checked(bf, "adEmail") && !okEmail(val(bf, "email"))) bad.push("email");
      if (!checked(bf, "privacy")) bad.push("privacy");
      if (bad.length) {
        mark(bf, bad);
        setMsg(bf, "빨간 칸을 확인해 주세요.", "error");
        return;
      }
      mark(bf, []);
      var btn = bf.querySelector('button[type="submit"]');
      btn.disabled = true;
      setMsg(bf, "신청하는 중입니다…", "");
      send({
        kind: "booklet",
        booklet: bf.getAttribute("data-booklet"),
        phone: val(bf, "phone"),
        privacy: true,
        adSms: checked(bf, "adSms"),
        adKakao: checked(bf, "adKakao"),
        adEmail: checked(bf, "adEmail"),
        email: checked(bf, "adEmail") ? val(bf, "email") : "",
        website: val(bf, "website"),
        formStartedAt: startedAt,
        sourcePage: location.pathname,
        utm: UTM,
      }).then(function (res) {
        if (res.ok) {
          showDone(bf, res.receipt);
        } else {
          if (res.fields) mark(bf, res.fields);
          setMsg(bf, res.message || "잠시 뒤 다시 시도해 주세요.", "error");
          btn.disabled = false;
        }
      }).catch(function () {
        setMsg(bf, "인터넷 연결을 확인하고 다시 시도해 주세요.", "error");
        btn.disabled = false;
      });
    });
  }

  /* 링크 복사(공유) */
  document.querySelectorAll("[data-copy-link]").forEach(function (b) {
    b.addEventListener("click", function () {
      var url = b.getAttribute("data-copy-link") || location.href.split("#")[0];
      var done = function () {
        var old = b.textContent;
        b.textContent = "링크를 복사했어요";
        setTimeout(function () { b.textContent = old; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt("아래 주소를 복사해 주세요", url); });
      } else {
        window.prompt("아래 주소를 복사해 주세요", url);
      }
    });
  });

  /* 칼럼 목록: 분류·검색 */
  var list = document.querySelector("[data-column-list]");
  if (list) {
    var items = Array.prototype.slice.call(list.querySelectorAll("[data-cat]"));
    var current = "전체";
    var search = document.getElementById("p3-search");
    var apply = function () {
      var q = search ? search.value.trim() : "";
      items.forEach(function (it) {
        var okCat = current === "전체" || it.getAttribute("data-cat") === current;
        var okQ = !q || (it.getAttribute("data-title") || "").indexOf(q) >= 0;
        it.classList.toggle("p3-hidden", !(okCat && okQ));
      });
    };
    document.querySelectorAll("[data-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        current = b.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach(function (x) { x.classList.toggle("is-on", x === b); });
        apply();
      });
    });
    if (search) search.addEventListener("input", apply);
  }

  /* 칼럼 글: 목차 자동 만들기 */
  var body = document.querySelector(".p3-body");
  var tocBox = document.querySelector("[data-toc]");
  if (body && tocBox) {
    var hs = body.querySelectorAll("h2");
    if (hs.length >= 2) {
      var ol = document.createElement("ol");
      hs.forEach(function (h, i) {
        if (!h.id) h.id = "s" + (i + 1);
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "#" + h.id;
        a.textContent = h.textContent;
        li.appendChild(a);
        ol.appendChild(li);
      });
      tocBox.appendChild(ol);
      tocBox.hidden = false;
    }
  }
})();
