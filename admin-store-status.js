import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";

import {
  collection,
  doc,
  getDocs,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";


let currentAdmin = null;
let storesData = [];
let usersMap = new Map();

const style = document.createElement("style");

style.textContent = `
#storeStatusButton {
  position:fixed;
  right:15px;
  bottom:105px;
  z-index:99990;
  border:0;
  border-radius:30px;
  padding:13px 18px;
  background:linear-gradient(120deg,#101b3d,#087f5b);
  color:#fff;
  font-weight:bold;
  font-size:14px;
  box-shadow:0 5px 18px #0003;
  cursor:pointer;
  font-family:Arial,sans-serif;
}
#storeStatusPanel {
  position:fixed;
  inset:0;
  z-index:99999;
  background:#f2f5f4;
  overflow:auto;
  padding:15px;
  font-family:Arial,sans-serif;
  direction:rtl;
  color:#26332e;
}
#storeStatusPanel[hidden] {
  display:none !important;
}
.store-status-head {
  max-width:850px;
  margin:0 auto 15px;
  background:linear-gradient(120deg,#101b3d,#087f5b);
  color:white;
  padding:19px;
  border-radius:17px;
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:10px;
}
.store-status-head h2 {
  margin:0;
  font-size:19px;
}
.store-status-close {
  background:#ffffff22;
  border:1px solid #ffffff55;
  color:white;
  border-radius:10px;
  padding:10px 13px;
  cursor:pointer;
}
.store-status-content {
  max-width:850px;
  margin:auto;
}
.store-status-search {
  width:100%;
  padding:14px;
  border:1px solid #dce6e1;
  border-radius:12px;
  font-size:15px;
  margin:5px 0 15px;
  box-sizing:border-box;
}
.store-status-summary {
  display:grid;
  grid-template-columns:repeat(3,1fr);
  gap:9px;
  margin-bottom:15px;
}
.store-status-stat {
  background:white;
  border:1px solid #e5ece8;
  border-radius:13px;
  padding:13px 7px;
  text-align:center;
}
.store-status-stat strong {
  display:block;
  color:#087f5b;
  font-size:22px;
  margin-bottom:5px;
}
.store-status-stat span {
  font-size:12px;
  color:#718078;
}
.store-status-card {
  background:white;
  border:1px solid #e5ece8;
  border-radius:15px;
  padding:16px;
  margin-bottom:12px;
  box-shadow:0 3px 10px #00000008;
}
.store-status-card h3 {
  margin:0 0 8px;
  color:#101b3d;
  font-size:18px;
}
.store-status-meta {
  color:#68766e;
  font-size:13px;
  line-height:1.9;
}
.store-status-badge {
  display:inline-block;
  border-radius:20px;
  padding:6px 11px;
  font-size:12px;
  font-weight:bold;
  margin:8px 0;
}
.store-status-active {
  color:#087f5b;
  background:#e5f5ed;
}
.store-status-paused {
  color:#a33b32;
  background:#ffeded;
}
.store-status-reason {
  background:#fff8e7;
  border:1px solid #f3e2b7;
  color:#765c20;
  border-radius:10px;
  padding:10px;
  margin:9px 0;
  font-size:13px;
  line-height:1.8;
}
.store-status-actions {
  display:flex;
  gap:9px;
  margin-top:12px;
}
.store-status-actions button {
  flex:1;
  border:0;
  border-radius:10px;
  padding:12px 8px;
  color:white;
  font-weight:bold;
  cursor:pointer;
}
.store-pause-button {
  background:#b83c35;
}
.store-activate-button {
  background:#087f5b;
}
.store-status-actions button:disabled {
  opacity:.55;
  cursor:wait;
}
.store-status-empty {
  background:white;
  border-radius:14px;
  padding:25px;
  text-align:center;
  line-height:2;
}
@media(max-width:480px) {
  .store-status-summary {
    grid-template-columns:1fr 1fr;
  }
  .store-status-actions {
    flex-direction:column;
  }
}
`;

document.head.appendChild(style);


const button = document.createElement("button");
button.id = "storeStatusButton";
button.textContent = "⏸️ حالة المتاجر";
button.hidden = true;
document.body.appendChild(button);


const panel = document.createElement("section");
panel.id = "storeStatusPanel";
panel.hidden = true;

panel.innerHTML = `
  <header class="store-status-head">
    <h2>🏪 إدارة حالة المتاجر</h2>
    <button class="store-status-close" id="closeStoreStatus">
      إغلاق ✕
    </button>
  </header>

  <main class="store-status-content">
    <div class="store-status-summary">
      <div class="store-status-stat">
        <strong id="statusTotal">0</strong>
        <span>إجمالي المتاجر</span>
      </div>
      <div class="store-status-stat">
        <strong id="statusActive">0</strong>
        <span>متاجر نشطة</span>
      </div>
      <div class="store-status-stat">
        <strong id="statusPaused">0</strong>
        <span>متاجر موقوفة</span>
      </div>
    </div>

    <input
      id="storeStatusSearch"
      class="store-status-search"
      type="search"
      placeholder="ابحث باسم المتجر أو التاجر أو المنطقة..."
    >

    <div id="storeStatusList">
      <div class="store-status-empty">جاري تحميل المتاجر...</div>
    </div>
  </main>
`;

document.body.appendChild(panel);


const $ = id => document.getElementById(id);


$("closeStoreStatus").addEventListener("click", () => {
  panel.hidden = true;
});


button.addEventListener("click", async () => {
  panel.hidden = false;
  await loadStores();
});


$("storeStatusSearch").addEventListener("input", renderStores);


function getStatus(store) {
  return store.status === "paused" ? "paused" : "active";
}


function getOwnerName(store) {
  const owner = usersMap.get(store.ownerUid);

  if (!owner) {
    return "مالك غير مرتبط";
  }

  return owner.name
    || owner.fullName
    || owner.displayName
    || owner.email
    || "تاجر سِلّتي";
}


function updateStatistics() {
  const active = storesData.filter(
    store => getStatus(store) === "active"
  ).length;

  const paused = storesData.length - active;

  $("statusTotal").textContent = storesData.length;
  $("statusActive").textContent = active;
  $("statusPaused").textContent = paused;
}


async function loadStores() {
  $("storeStatusList").innerHTML =
    `<div class="store-status-empty">⏳ جاري تحميل البيانات...</div>`;

  try {
    const [storesSnapshot, usersSnapshot] = await Promise.all([
      getDocs(collection(db, "stores")),
      getDocs(collection(db, "users"))
    ]);

    storesData = storesSnapshot.docs.map(item => ({
      ...item.data(),
      id: item.id
    }));

    usersMap.clear();

    usersSnapshot.forEach(item => {
      usersMap.set(item.id, item.data());
    });

    updateStatistics();
    renderStores();

  } catch (error) {
    console.error("Store status loading error:", error);

    $("storeStatusList").innerHTML = `
      <div class="store-status-empty">
        ⚠️ تعذر تحميل المتاجر.
        <br>
        تحقق من اتصال الإنترنت وصلاحيات المدير.
      </div>
    `;
  }
}


function renderStores() {
  const list = $("storeStatusList");

  const search = $("storeStatusSearch")
    .value.trim().toLowerCase();

  list.innerHTML = "";

  const filtered = storesData.filter(store => {
    const owner = getOwnerName(store);

    const text = [
      store.name || "",
      store.type || "",
      store.region || "",
      store.ownerUid || "",
      owner
    ].join(" ").toLowerCase();

    return text.includes(search);
  });

  if (!filtered.length) {
    list.innerHTML = `
      <div class="store-status-empty">
        لا توجد متاجر مطابقة للبحث.
      </div>
    `;
    return;
  }

  filtered.forEach(store => {
    const status = getStatus(store);
    const owner = getOwnerName(store);

    const card = document.createElement("article");
    card.className = "store-status-card";

    const title = document.createElement("h3");
    title.textContent = "🏪 " + (store.name || "متجر بدون اسم");

    const meta = document.createElement("div");
    meta.className = "store-status-meta";
    meta.textContent =
      "النشاط: " + (store.type || "غير محدد")
      + " | المنطقة: " + (store.region || "غير محددة")
      + " | التاجر: " + owner;

    const badge = document.createElement("span");
    badge.className =
      "store-status-badge "
      + (status === "active"
        ? "store-status-active"
        : "store-status-paused");

    badge.textContent =
      status === "active"
        ? "● المتجر نشط"
        : "⏸ المتجر موقوف مؤقتاً";

    card.appendChild(title);
    card.appendChild(meta);
    card.appendChild(badge);

    if (status === "paused" && store.pauseReason) {
      const reason = document.createElement("div");
      reason.className = "store-status-reason";
      reason.textContent = "سبب الإيقاف: " + store.pauseReason;
      card.appendChild(reason);
    }

    if (store.statusUpdatedAt) {
      const updated = document.createElement("div");
      updated.className = "store-status-meta";

      const date = store.statusUpdatedAt.toDate
        ? store.statusUpdatedAt.toDate().toLocaleString("ar")
        : "وقت التحديث غير متاح";

      updated.textContent = "آخر تغيير للحالة: " + date;
      card.appendChild(updated);
    }

    const actions = document.createElement("div");
    actions.className = "store-status-actions";

    const actionButton = document.createElement("button");

    actionButton.className =
      status === "active"
        ? "store-pause-button"
        : "store-activate-button";

    actionButton.textContent =
      status === "active"
        ? "⏸ إيقاف المتجر"
        : "✓ إعادة تفعيل المتجر";

    actionButton.addEventListener("click", () => {
      changeStoreStatus(store, actionButton);
    });

    actions.appendChild(actionButton);
    card.appendChild(actions);
    list.appendChild(card);
  });
}


async function changeStoreStatus(store, actionButton) {
  const oldStatus = getStatus(store);

  const newStatus =
    oldStatus === "active" ? "paused" : "active";

  let reason = "";

  if (newStatus === "paused") {
    reason = prompt(
      "اكتب سبب إيقاف المتجر. هذا السبب سيظهر في سجل الإدارة:"
    );

    if (reason === null) return;

    reason = reason.trim();

    if (!reason) {
      alert("يجب كتابة سبب الإيقاف.");
      return;
    }

    if (reason.length > 500) {
      alert("سبب الإيقاف يجب ألا يتجاوز 500 حرف.");
      return;
    }

  } else {
    const confirmed = confirm(
      "هل تريد إعادة تفعيل متجر " + (store.name || "") + "؟"
    );

    if (!confirmed) return;
  }

  if (!currentAdmin) {
    alert("انتهت جلسة المدير. سجل الدخول مرة أخرى.");
    return;
  }

  actionButton.disabled = true;
  actionButton.textContent = "جارٍ الحفظ...";

  try {
    const storeRef = doc(db, "stores", store.id);

    const eventRef = doc(collection(db, "securityEvents"));

    const batch = writeBatch(db);

    const pauseReason = newStatus === "paused" ? reason : "";

    batch.update(storeRef, {
      status: newStatus,
      pauseReason: pauseReason,
      statusUpdatedAt: serverTimestamp(),
      statusUpdatedBy: currentAdmin.uid,
      lastSecurityEventId: eventRef.id
    });

    batch.set(eventRef, {
      eventType: "store_status_changed",
      storeId: store.id,
      storeName: store.name || "متجر سِلّتي",
      oldStatus: oldStatus,
      newStatus: newStatus,
      reason: pauseReason,
      actorUid: currentAdmin.uid,
      actorEmail: currentAdmin.email || "",
      createdAt: serverTimestamp()
    });

    await batch.commit();

    alert(
      newStatus === "paused"
        ? "تم إيقاف المتجر وتسجيل العملية أمنياً."
        : "تمت إعادة تفعيل المتجر بنجاح."
    );

    await loadStores();

  } catch (error) {
    console.error("Store status update error:", error);

    alert(
      "تعذر تغيير حالة المتجر.\n"
      + "تحقق من نشر قواعد Firestore الجديدة.\n"
      + (error.code || error.message || "")
    );

    actionButton.disabled = false;
    actionButton.textContent =
      oldStatus === "active"
        ? "⏸ إيقاف المتجر"
        : "✓ إعادة تفعيل المتجر";
  }
}


// =====================================
// التحقق من المدير
// =====================================

onAuthStateChanged(auth, async user => {
  currentAdmin = null;
  button.hidden = true;

  if (!user) return;

  try {
    const { getDoc } = await import(
      "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js"
    );

    const userSnapshot = await getDoc(
      doc(db, "users", user.uid)
    );

    if (!userSnapshot.exists()) return;

    if (userSnapshot.data().role !== "admin") return;

    currentAdmin = user;
    button.hidden = false;

  } catch (error) {
    console.error("Admin verification error:", error);
  }
});
