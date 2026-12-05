import { auth, db } from "./firebase.js";

import {
onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";

import {
collection,
doc,
getDoc,
getDocs,
writeBatch,
serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

/* =========================================
إدارة حالة المتاجر
سِلّتي
========================================= */

const STATUS_ACTIVE = "active";
const STATUS_PAUSED = "paused";

let currentAdmin = null;
let storesCache = [];
let interfaceCreated = false;
let verificationVersion = 0;

function storeStatus(store) {
return store.status === STATUS_PAUSED
? STATUS_PAUSED
: STATUS_ACTIVE;
}

function escapeHTML(value = "") {
return String(value).replace(/[&<>"']/g, char => ({
"&": "&",
"<": "<",
">": ">",
'"': """,
"'": "'"
})[char]);
}

function notify(message) {
if (typeof window.showToast === "function") {
window.showToast(message);
} else {
alert(message);
}
}

async function verifyAdmin() {
const user = auth.currentUser;

if (!user) {
currentAdmin = null;
return null;
}

const snapshot = await getDoc(doc(db, "users", user.uid));

if (
!auth.currentUser ||
auth.currentUser.uid !== user.uid ||
!snapshot.exists() ||
snapshot.data().role !== "admin"
) {
currentAdmin = null;
return null;
}

currentAdmin = user;
return user;
}

function isCurrentAdmin(uid) {
return !!(
currentAdmin &&
auth.currentUser &&
auth.currentUser.uid === uid &&
currentAdmin.uid === uid
);
}

/* =========================================
إنشاء الواجهة
========================================= */

function createInterface() {
if (interfaceCreated) return;
interfaceCreated = true;

const style = document.createElement("style");

style.textContent = "#silatiStoreStatusButton { display:none; position:fixed; left:18px; bottom:85px; z-index:9998; border:0; border-radius:30px; padding:13px 19px; background:#075b43; color:#fff; font-weight:bold; font-size:14px; box-shadow:0 5px 20px #0003; cursor:pointer; } #silatiStoreStatusOverlay { display:none; position:fixed; inset:0; z-index:99999; background:#0009; padding:15px; overflow-y:auto; align-items:center; justify-content:center; } #silatiStoreStatusPanel { background:#f5f8f6; width:100%; max-width:650px; max-height:90vh; overflow-y:auto; border-radius:20px; padding:18px; direction:rtl; font-family:inherit; color:#183b30; } .silati-status-head { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:15px; } .silati-status-head h2 {margin:0;font-size:19px} .silati-status-close { border:0; background:#e5ece8; width:38px; height:38px; border-radius:50%; font-size:20px; cursor:pointer; } .silati-status-summary { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:15px; } .silati-status-stat { background:#fff; border-radius:13px; padding:13px; text-align:center; box-shadow:0 2px 8px #0000000a; } .silati-status-stat strong { display:block; font-size:24px; margin-bottom:4px; } .silati-status-search { width:100%; padding:13px; border:1px solid #dce7e1; border-radius:12px; outline:none; margin-bottom:13px; font-size:14px; box-sizing:border-box; } .silati-status-card { background:#fff; border:1px solid #e5ece8; border-radius:15px; padding:14px; margin-bottom:11px; } .silati-status-card h3 {margin:0 0 7px;font-size:16px} .silati-status-info {color:#66766e;font-size:13px;line-height:1.8} .silati-status-badge { display:inline-block; padding:5px 10px; border-radius:20px; font-size:12px; font-weight:bold; margin:5px 0 9px; } .silati-active {background:#e1f5e9;color:#087f45} .silati-paused {background:#ffebeb;color:#c62828} .silati-status-actions {display:flex;gap:8px;margin-top:10px} .silati-status-actions button { flex:1; border:0; border-radius:10px; padding:11px 8px; font-weight:bold; cursor:pointer; font-size:13px; } .silati-status-actions button:disabled {opacity:.55;cursor:not-allowed} .silati-pause-btn {background:#ffeded;color:#bd2525} .silati-activate-btn {background:#e1f5e9;color:#087f45} .silati-status-empty {text-align:center;padding:30px 10px;color:#718078} .silati-status-loading {text-align:center;padding:25px;color:#64756b} .silati-status-reason { background:#fff8e8; color:#80621d; padding:9px; border-radius:9px; font-size:12px; margin-top:8px; } @media(max-width:450px) { #silatiStoreStatusPanel {padding:13px} #silatiStoreStatusButton {left:10px;bottom:75px} }";

document.head.appendChild(style);

const button = document.createElement("button");
button.id = "silatiStoreStatusButton";
button.type = "button";
button.textContent = "⏸️ حالة المتاجر";
button.addEventListener("click", openStatusPanel);
document.body.appendChild(button);

const overlay = document.createElement("div");
overlay.id = "silatiStoreStatusOverlay";

overlay.innerHTML = `
<div id="silatiStoreStatusPanel">
<div class="silati-status-head">
<h2>🏪 إدارة حالة المتاجر</h2>
<button class="silati-status-close" id="silatiStatusClose" type="button">×</button>
</div>

  <div class="silati-status-summary">
    <div class="silati-status-stat">
      <strong id="silatiActiveCount">0</strong>
      <span>متاجر نشطة</span>
    </div>
    <div class="silati-status-stat">
      <strong id="silatiPausedCount">0</strong>
      <span>متاجر موقوفة</span>
    </div>
  </div>

  <input
    id="silatiStatusSearch"
    class="silati-status-search"
    placeholder="ابحث باسم المتجر أو المنطقة..."
  >

  <div id="silatiStatusList">
    <div class="silati-status-loading">جاري انتظار التحقق...</div>
  </div>
</div>

`;

document.body.appendChild(overlay);

overlay.addEventListener("click", event => {
if (event.target === overlay) closeStatusPanel();
});

document.getElementById("silatiStatusClose")
.addEventListener("click", closeStatusPanel);

document.getElementById("silatiStatusSearch")
.addEventListener("input", renderStores);
}

/* =========================================
فتح وإغلاق اللوحة
========================================= */

async function openStatusPanel() {
const admin = await verifyAdmin();

if (!admin) {
closeStatusPanel();
const button = document.getElementById("silatiStoreStatusButton");
if (button) button.style.display = "none";
notify("هذه الأداة مخصصة لحساب المدير فقط.");
return;
}

const overlay = document.getElementById("silatiStoreStatusOverlay");
if (!overlay) return;

overlay.style.display = "flex";
await loadStores();
}

function closeStatusPanel() {
const overlay = document.getElementById("silatiStoreStatusOverlay");
if (overlay) overlay.style.display = "none";
}

/* =========================================
تحميل المتاجر
========================================= */

async function loadStores() {
const admin = await verifyAdmin();
const list = document.getElementById("silatiStatusList");

if (!admin || !list) {
closeStatusPanel();
return;
}

list.innerHTML = "<div class="silati-status-loading"> جاري تحميل بيانات المتاجر... </div>";

try {
const snapshot = await getDocs(collection(db, "stores"));

if (!isCurrentAdmin(admin.uid)) return;

storesCache = snapshot.docs.map(item => ({
  id: item.id,
  ...item.data()
}));

renderStores();

} catch (error) {
console.error("Store status loading error:", error);

list.innerHTML = `
  <div class="silati-status-empty">
    تعذر تحميل المتاجر.<br>
    تحقق من اتصال الإنترنت وصلاحيات Firestore.
  </div>
`;

}
}

/* =========================================
عرض المتاجر
========================================= */

function renderStores() {
const list = document.getElementById("silatiStatusList");

if (
!list ||
!currentAdmin ||
!isCurrentAdmin(currentAdmin.uid)
) return;

const search = (
document.getElementById("silatiStatusSearch")?.value || ""
).trim().toLowerCase();

const activeCount = storesCache.filter(
store => storeStatus(store) === STATUS_ACTIVE
).length;

const pausedCount = storesCache.length - activeCount;

document.getElementById("silatiActiveCount").textContent = activeCount;
document.getElementById("silatiPausedCount").textContent = pausedCount;

const filtered = storesCache.filter(store => {
const text = [
store.name,
store.region,
store.type
].join(" ").toLowerCase();

return text.includes(search);

});

if (!filtered.length) {
list.innerHTML = "<div class="silati-status-empty"> لا توجد متاجر مطابقة للبحث. </div>";
return;
}

list.innerHTML = filtered.map(store => {
const active = storeStatus(store) === STATUS_ACTIVE;

const badge = active
  ? `<span class="silati-status-badge silati-active">● نشط</span>`
  : `<span class="silati-status-badge silati-paused">● موقوف مؤقتاً</span>`;

const reason = !active && store.pauseReason
  ? `<div class="silati-status-reason">سبب الإيقاف: ${escapeHTML(store.pauseReason)}</div>`
  : "";

const action = active
  ? `<button class="silati-pause-btn" data-action="pause" data-id="${escapeHTML(store.id)}" type="button">⏸️ إيقاف المتجر</button>`
  : `<button class="silati-activate-btn" data-action="activate" data-id="${escapeHTML(store.id)}" type="button">✅ إعادة التفعيل</button>`;

return `
  <div class="silati-status-card">
    <h3>🏪 ${escapeHTML(store.name || "متجر بلا اسم")}</h3>
    <div class="silati-status-info">
      النوع: ${escapeHTML(store.type || "غير محدد")}<br>
      المنطقة: ${escapeHTML(store.region || "غير محددة")}
    </div>
    ${badge}
    ${reason}
    <div class="silati-status-actions">${action}</div>
  </div>
`;

}).join("");

list.querySelectorAll("button[data-action]").forEach(button => {
button.addEventListener("click", async () => {
if (!(await verifyAdmin())) {
resetAdminSession();
return;
}

  button.disabled = true;

  try {
    const storeId = button.dataset.id;
    const action = button.dataset.action;

    if (action === "pause") {
      await pauseStore(storeId);
    } else {
      await activateStore(storeId);
    }
  } finally {
    button.disabled = false;
  }
});

});
}

/* =========================================
إيقاف متجر
========================================= */

async function pauseStore(storeId) {
if (!(await verifyAdmin())) return;

const store = storesCache.find(item => item.id === storeId);
if (!store) return;

const reason = prompt("اكتب سبب إيقاف متجر "${store.name || ""}":");
if (reason === null) return;

if (!reason.trim()) {
alert("يجب كتابة سبب الإيقاف.");
return;
}

if (!confirm("هل تريد إيقاف متجر "${store.name || ""}" مؤقتاً؟")) return;

await changeStoreStatus(store, STATUS_PAUSED, reason.trim());
}

/* =========================================
إعادة تفعيل متجر
========================================= */

async function activateStore(storeId) {
if (!(await verifyAdmin())) return;

const store = storesCache.find(item => item.id === storeId);
if (!store) return;

if (!confirm("هل تريد إعادة تفعيل متجر "${store.name || ""}"؟")) return;

await changeStoreStatus(store, STATUS_ACTIVE, "");
}

/* =========================================
تنفيذ تغيير الحالة وتسجيل الحدث
========================================= */

async function changeStoreStatus(store, newStatus, reason) {
const admin = await verifyAdmin();

if (!admin) {
notify("تعذر التحقق من حساب المدير.");
closeStatusPanel();
return;
}

const oldStatus = storeStatus(store);

if (oldStatus === newStatus) {
notify("المتجر يحمل هذه الحالة بالفعل.");
return;
}

try {
if (!(await verifyAdmin())) {
throw new Error("admin-verification-failed");
}

const batch = writeBatch(db);
const storeRef = doc(db, "stores", store.id);
const eventRef = doc(collection(db, "securityEvents"));

batch.update(storeRef, {
  status: newStatus,
  pauseReason: reason,
  statusUpdatedAt: serverTimestamp(),
  statusUpdatedBy: admin.uid,
  lastSecurityEventId: eventRef.id
});

batch.set(eventRef, {
  eventType: "store_status_changed",
  storeId: store.id,
  storeName: store.name || "",
  oldStatus,
  newStatus,
  reason,
  actorUid: admin.uid,
  actorEmail: admin.email || "",
  createdAt: serverTimestamp()
});

await batch.commit();

if (!isCurrentAdmin(admin.uid)) return;

store.status = newStatus;
store.pauseReason = reason;

renderStores();

notify(
  newStatus === STATUS_PAUSED
    ? "تم إيقاف المتجر بنجاح."
    : "تمت إعادة تفعيل المتجر بنجاح."
);

} catch (error) {
console.error("Store status update error:", error);

if (error.code === "permission-denied") {
  notify("رفضت قواعد Firestore العملية. لم يتم تغيير حالة المتجر.");
} else {
  notify("تعذر تغيير حالة المتجر. حاول مرة أخرى.");
}

}
}

/* =========================================
إنهاء جلسة المدير
========================================= */

function resetAdminSession() {
currentAdmin = null;
storesCache = [];

const button = document.getElementById("silatiStoreStatusButton");
if (button) button.style.display = "none";

closeStatusPanel();

const list = document.getElementById("silatiStatusList");
if (list) {
list.innerHTML = "<div class="silati-status-empty"> انتهت جلسة المدير. يرجى تسجيل الدخول بحساب المدير. </div>";
}
}

/* =========================================
التحقق من صلاحية المدير
========================================= */

onAuthStateChanged(auth, async user => {
const version = ++verificationVersion;

resetAdminSession();

if (!user) return;

try {
const userSnapshot = await getDoc(doc(db, "users", user.uid));

if (
  version !== verificationVersion ||
  !auth.currentUser ||
  auth.currentUser.uid !== user.uid
) return;

if (
  !userSnapshot.exists() ||
  userSnapshot.data().role !== "admin"
) return;

currentAdmin = user;

createInterface();

const button = document.getElementById("silatiStoreStatusButton");
if (button) button.style.display = "block";

} catch (error) {
console.error("Admin verification error:", error);
resetAdminSession();
}
}); 
