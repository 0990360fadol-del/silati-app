import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";

import {
    doc,
    getDoc,
    collection,
    getDocs,
    updateDoc,
    writeBatch,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

let adminUid = null;
let authorized = false;
let suppliers = [];
let products = [];
let users = [];
let supplierFilter = "all";
let productFilter = "all";
let initialized = false;

const $ = id => document.getElementById(id);

function verifyCurrentAdmin() {
    return Boolean(
        authorized &&
        adminUid &&
        auth.currentUser &&
        auth.currentUser.uid === adminUid
    );
}

async function verifyAdminSession() {
    if (!verifyCurrentAdmin()) return false;

    const uid = adminUid;
    const snap = await getDoc(doc(db, "users", uid));

    return Boolean(
        verifyCurrentAdmin() &&
        auth.currentUser.uid === uid &&
        snap.exists() &&
        snap.data().role === "admin"
    );
}

function safe(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function statusName(status) {
    return ({
        pending: "بانتظار المراجعة",
        active: "نشط ومعتمد",
        paused: "موقوف",
        rejected: "مرفوض"
    })[status] || "غير محدد";
}

function showMessage(message, type = "info") {
    const box = $("wholesaleAdminMessage");
    if (!box) return;

    box.textContent = message;
    box.className = "wh-admin-message show " + type;
}

function insertStyles() {
    if ($("wholesaleAdminStyles")) return;

    const style = document.createElement("style");
    style.id = "wholesaleAdminStyles";

    style.textContent = `
    #wholesaleAdminPanel{
        background:#fff;
        padding:18px;
        border-radius:15px;
        margin:18px 0;
        box-shadow:0 2px 9px #0000000c
    }

    #wholesaleAdminPanel h2,
    #wholesaleAdminPanel h3{
        color:#087f5b
    }

    .wh-admin-stats{
        display:grid;
        grid-template-columns:repeat(2,1fr);
        gap:10px;
        margin:14px 0
    }

    .wh-admin-stat{
        background:#f2f8f5;
        border:1px solid #dceee4;
        border-radius:12px;
        padding:14px;
        text-align:center
    }

    .wh-admin-stat small{
        display:block;
        color:#68766e;
        margin-bottom:8px
    }

    .wh-admin-stat strong{
        font-size:23px;
        color:#087f5b
    }

    .wh-admin-input{
        width:100%;
        padding:12px;
        border:1px solid #dce7e0;
        border-radius:9px;
        margin:7px 0;
        font:14px Arial;
        background:#fff
    }

    .wh-admin-tabs{
        display:flex;
        gap:7px;
        overflow:auto;
        margin:12px 0
    }

    .wh-admin-tabs button{
        border:0;
        border-radius:20px;
        padding:9px 13px;
        background:#eaf2ed;
        color:#315c48;
        white-space:nowrap
    }

    .wh-admin-tabs button.active{
        background:#087f5b;
        color:#fff
    }

    .wh-admin-card{
        border:1px solid #e5ece7;
        border-radius:12px;
        padding:13px;
        margin:11px 0;
        background:#fff
    }

    .wh-admin-card h4{
        margin:0 0 9px;
        color:#075b43
    }

    .wh-admin-card p{
        font-size:13px;
        line-height:1.8;
        white-space:pre-line;
        overflow-wrap:anywhere
    }

    .wh-admin-badge{
        display:inline-block;
        padding:5px 10px;
        border-radius:20px;
        background:#fff4d8;
        color:#805e0b;
        font-size:11px
    }

    .wh-admin-badge.active{
        background:#e2f5e8;
        color:#087f42
    }

    .wh-admin-badge.paused,
    .wh-admin-badge.rejected{
        background:#fdebea;
        color:#a12b22
    }

    .wh-admin-actions{
        display:flex;
        gap:7px;
        flex-wrap:wrap;
        margin-top:10px
    }

    .wh-admin-actions button{
        flex:1;
        min-width:90px;
        padding:10px;
        border:0;
        border-radius:8px;
        color:#fff;
        background:#087f5b
    }

    .wh-admin-actions .pause{
        background:#fff0ce;
        color:#805e0b
    }

    .wh-admin-actions .reject{
        background:#fdebea;
        color:#a12b22
    }

    .wh-admin-actions button:disabled{
        opacity:.5
    }

    .wh-admin-empty{
        padding:18px;
        text-align:center;
        background:#f7faf8;
        border-radius:10px;
        color:#748078;
        line-height:1.8
    }

    .wh-admin-message{
        display:none;
        padding:12px;
        border-radius:9px;
        margin:12px 0;
        font-size:13px;
        line-height:1.8
    }

    .wh-admin-message.show{
        display:block
    }

    .wh-admin-message.success{
        background:#e4f5e9;
        color:#176b37
    }

    .wh-admin-message.error{
        background:#fdebea;
        color:#a12b22
    }

    .wh-admin-message.info{
        background:#eaf3ff;
        color:#24568b
    }

    .wh-admin-orders-link{
        display:flex;
        align-items:center;
        justify-content:center;
        gap:9px;
        width:100%;
        padding:15px;
        margin:15px 0 20px;
        border:0;
        border-radius:12px;
        background:linear-gradient(135deg,#075b43,#087f5b);
        color:#fff;
        font-size:15px;
        font-weight:bold;
        text-decoration:none;
        box-shadow:0 4px 12px #075b4330;
        transition:transform .2s,box-shadow .2s
    }

    .wh-admin-orders-link:active{
        transform:scale(.98)
    }

    @media(min-width:650px){
        .wh-admin-stats{
            grid-template-columns:repeat(4,1fr)
        }
    }
    `;

    document.head.appendChild(style);
}

function insertPanel() {
    if ($("wholesaleAdminPanel")) return;

    const panel = document.createElement("section");
    panel.id = "wholesaleAdminPanel";

    panel.innerHTML = `
    <h2>🏪 سوق الحلة | إدارة الموردين ومنتجات الجملة</h2>

    <p style="font-size:13px;line-height:1.8;color:#68766e">
        إدارة حسابات الموردين ومراجعة منتجات الجملة واعتمادها لتظهر في سوق الحلة.
    </p>

    <a
        href="./admin-wholesale-orders.html"
        class="wh-admin-orders-link"
        id="whAdminOrdersLink"
    >
        📦 إدارة طلبات سوق الحلة
        <span>←</span>
    </a>

    <div class="wh-admin-stats">
        <div class="wh-admin-stat">
            <small>الموردون</small>
            <strong id="whSuppliersCount">0</strong>
        </div>

        <div class="wh-admin-stat">
            <small>موردون بانتظار الاعتماد</small>
            <strong id="whPendingSuppliers">0</strong>
        </div>

        <div class="wh-admin-stat">
            <small>منتجات الجملة</small>
            <strong id="whProductsCount">0</strong>
        </div>

        <div class="wh-admin-stat">
            <small>منتجات بانتظار الاعتماد</small>
            <strong id="whPendingProducts">0</strong>
        </div>
    </div>

    <div class="wh-admin-message" id="wholesaleAdminMessage"></div>

    <h3>👤 ترقية حساب إلى مورد</h3>

    <input
        id="whUserSearch"
        class="wh-admin-input"
        placeholder="ابحث بالبريد أو الاسم أو UID"
    >

    <div id="whUserResults">
        <div class="wh-admin-empty">
            اكتب ثلاثة أحرف على الأقل للبحث.
        </div>
    </div>

    <hr class="order-divider">

    <h3>🏪 إدارة الموردين</h3>

    <div class="wh-admin-tabs" id="whSupplierTabs">
        <button class="active" data-filter="all">الكل</button>
        <button data-filter="pending">بانتظار المراجعة</button>
        <button data-filter="active">النشطون</button>
        <button data-filter="paused">الموقوفون</button>
        <button data-filter="rejected">المرفوضون</button>
    </div>

    <input
        id="whSupplierSearch"
        class="wh-admin-input"
        placeholder="ابحث باسم المورد أو الهاتف أو المنطقة"
    >

    <div id="whSuppliersList">
        <div class="wh-admin-empty">جارٍ التحميل...</div>
    </div>

    <hr class="order-divider">

    <h3>📦 اعتماد منتجات الجملة</h3>

    <div class="wh-admin-tabs" id="whProductTabs">
        <button class="active" data-filter="all">الكل</button>
        <button data-filter="pending">بانتظار الاعتماد</button>
        <button data-filter="active">المعتمدة</button>
        <button data-filter="paused">الموقوفة</button>
        <button data-filter="rejected">المرفوضة</button>
    </div>

    <input
        id="whProductSearch"
        class="wh-admin-input"
        placeholder="ابحث باسم المنتج أو التصنيف أو المورد"
    >

    <div id="whProductsList">
        <div class="wh-admin-empty">جارٍ التحميل...</div>
    </div>

    <button
        id="whRefreshButton"
        class="action-button"
        style="margin-top:14px"
    >
        🔄 تحديث بيانات سوق الحلة
    </button>
    `;

    const logoutButton = $("logoutBtn");
    const container = logoutButton?.parentElement;

    if (container) {
        container.insertBefore(panel, logoutButton);
    } else {
        document.body.appendChild(panel);
    }
}

function supplierName(uid) {
    const supplier = suppliers.find(item => item.id === uid);
    return supplier?.name || "مورد غير معروف";
}

function renderStats() {
    $("whSuppliersCount").textContent = suppliers.length;

    $("whPendingSuppliers").textContent =
        suppliers.filter(item => item.status === "pending").length;

    $("whProductsCount").textContent = products.length;

    $("whPendingProducts").textContent =
        products.filter(item => item.status === "pending").length;
}

function renderSuppliers() {
    if (!verifyCurrentAdmin()) return;

    const search = $("whSupplierSearch").value.trim().toLowerCase();

    const list = suppliers.filter(item => {
        const text = [
            item.name,
            item.phone,
            item.region,
            item.supplierUid,
            item.id,
            item.status
        ].map(value => String(value || "").toLowerCase()).join(" ");

        return text.includes(search) &&
            (supplierFilter === "all" || item.status === supplierFilter);
    });

    const box = $("whSuppliersList");
    box.innerHTML = "";

    if (!list.length) {
        box.innerHTML =
            '<div class="wh-admin-empty">لا توجد حسابات موردين مطابقة.</div>';
        return;
    }

    list.forEach(item => {
        const card = document.createElement("article");
        card.className = "wh-admin-card";

        const title = document.createElement("h4");
        title.textContent = "🏪 " + (item.name || "مورد بدون اسم");

        const badge = document.createElement("span");
        badge.className = "wh-admin-badge " + (item.status || "pending");
        badge.textContent = statusName(item.status);

        const info = document.createElement("p");
        info.textContent =
            "الهاتف: " + (item.phone || "غير مسجل") +
            "\nالمنطقة: " + (item.region || "غير محددة") +
            "\nUID: " + item.id;

        const actions = document.createElement("div");
        actions.className = "wh-admin-actions";

        [
            ["active", "اعتماد المورد", ""],
            ["paused", "إيقاف مؤقت", "pause"],
            ["rejected", "رفض المورد", "reject"]
        ].forEach(([status, label, css]) => {
            const button = document.createElement("button");
            button.textContent = label;
            button.className = css;
            button.disabled = item.status === status;

            button.addEventListener("click", () =>
                changeStatus(
                    "wholesaleSuppliers",
                    item,
                    status,
                    button,
                    "المورد"
                )
            );

            actions.appendChild(button);
        });

        card.append(title, badge, info, actions);
        box.appendChild(card);
    });
}

function renderProducts() {
    if (!verifyCurrentAdmin()) return;

    const search = $("whProductSearch").value.trim().toLowerCase();

    const list = products.filter(item => {
        const text = [
            item.name,
            item.category,
            item.unit,
            item.supplierUid,
            item.supplierId,
            supplierName(item.supplierUid || item.supplierId),
            item.status
        ].map(value => String(value || "").toLowerCase()).join(" ");

        return text.includes(search) &&
            (productFilter === "all" || item.status === productFilter);
    });

    const box = $("whProductsList");
    box.innerHTML = "";

    if (!list.length) {
        box.innerHTML =
            '<div class="wh-admin-empty">لا توجد منتجات مطابقة.</div>';
        return;
    }

    list.forEach(item => {
        const card = document.createElement("article");
        card.className = "wh-admin-card";

        const title = document.createElement("h4");
        title.textContent = "📦 " + (item.name || "منتج بدون اسم");

        const badge = document.createElement("span");
        badge.className = "wh-admin-badge " + (item.status || "pending");
        badge.textContent = statusName(item.status);

        const info = document.createElement("p");
        info.textContent =
            "السعر: " + Number(item.price || 0).toLocaleString("en-US") + " جنيه" +
            "\nالوحدة: " + (item.unit || "غير محددة") +
            "\nالتصنيف: " + (item.category || "غير محدد") +
            "\nأقل كمية: " + (item.minQty || item.minimumQuantity || 1) +
            "\nالمورد: " + supplierName(item.supplierUid || item.supplierId) +
            "\nUID المورد: " + (item.supplierUid || item.supplierId || "غير متوفر") +
            "\nمعرّف المنتج: " + item.id;

        const actions = document.createElement("div");
        actions.className = "wh-admin-actions";

        [
            ["active", "اعتماد المنتج", ""],
            ["paused", "إيقاف المنتج", "pause"],
            ["rejected", "رفض المنتج", "reject"]
        ].forEach(([status, label, css]) => {
            const button = document.createElement("button");
            button.textContent = label;
            button.className = css;
            button.disabled = item.status === status;

            button.addEventListener("click", () =>
                changeStatus(
                    "wholesaleProducts",
                    item,
                    status,
                    button,
                    "المنتج"
                )
            );

            actions.appendChild(button);
        });

        card.append(title, badge, info, actions);
        box.appendChild(card);
    });
}

async function changeStatus(collectionName, item, newStatus, button, label) {
    if (!verifyCurrentAdmin()) return;

    const title = item.name || item.id;

    if (!confirm(
        "هل تريد " +
        (newStatus === "active" ? "اعتماد" :
            newStatus === "paused" ? "إيقاف" : "رفض") +
        " " + label + "؟\n" + title
    )) return;

    button.disabled = true;

    try {
        if (!await verifyAdminSession()) {
            throw new Error("تعذر تأكيد صلاحية المدير.");
        }

        await updateDoc(doc(db, collectionName, item.id), {
            status: newStatus,
            updatedAt: serverTimestamp()
        });

        showMessage("تم تحديث حالة " + label + " بنجاح.", "success");

        await loadWholesaleData();

    } catch (error) {
        console.error(error);
        showMessage("تعذر تحديث الحالة: " + error.message, "error");

    } finally {
        button.disabled = false;
    }
}

function renderUserResults() {
    if (!verifyCurrentAdmin()) return;

    const search = $("whUserSearch").value.trim().toLowerCase();
    const box = $("whUserResults");

    box.innerHTML = "";

    if (search.length < 3) {
        box.innerHTML =
            '<div class="wh-admin-empty">اكتب ثلاثة أحرف على الأقل للبحث.</div>';
        return;
    }

    const matches = users.filter(user => {
        const text = [
            user.name,
            user.email,
            user.uid,
            user.role
        ].map(value => String(value || "").toLowerCase()).join(" ");

        return text.includes(search);
    }).slice(0, 20);

    if (!matches.length) {
        box.innerHTML =
            '<div class="wh-admin-empty">لم يتم العثور على حساب مطابق.</div>';
        return;
    }

    matches.forEach(user => {
        const card = document.createElement("div");
        card.className = "wh-admin-card";

        const title = document.createElement("h4");
        title.textContent = user.name || user.email || "مستخدم سِلّتي";

        const info = document.createElement("p");
        info.textContent =
            "البريد: " + (user.email || "غير متوفر") +
            "\nUID: " + user.uid +
            "\nالصلاحية الحالية: " + ({
                customer: "زبون",
                merchant: "تاجر",
                courier: "مندوب",
                admin: "مدير",
                supplier: "مورد"
            }[user.role] || "غير محدد");

        card.append(title, info);

        if (user.role === "supplier") {
            const badge = document.createElement("span");
            badge.className = "wh-admin-badge active";
            badge.textContent = "هذا الحساب مورد بالفعل";
            card.appendChild(badge);

        } else if (user.uid === adminUid) {
            const badge = document.createElement("span");
            badge.className = "wh-admin-badge rejected";
            badge.textContent = "لا يمكن تغيير حساب المدير الحالي";
            card.appendChild(badge);

        } else {
            const button = document.createElement("button");
            button.className = "action-button";
            button.textContent = "ترقية الحساب إلى مورد";

            button.addEventListener("click", () =>
                promoteUser(user, button)
            );

            card.appendChild(button);
        }

        box.appendChild(card);
    });
}

async function promoteUser(user, button) {
    if (
        !verifyCurrentAdmin() ||
        user.uid === adminUid ||
        user.role === "supplier"
    ) return;

    if (!confirm(
        "هل تريد ترقية هذا الحساب إلى مورد؟\n" +
        (user.email || user.uid) +
        "\nسيتم تسجيل العملية في سجل الأمان."
    )) return;

    button.disabled = true;
    button.textContent = "جارٍ تنفيذ العملية...";

    try {
        if (!await verifyAdminSession()) {
            throw new Error("تعذر تأكيد صلاحية المدير.");
        }

        const eventRef = doc(collection(db, "securityEvents"));
        const userRef = doc(db, "users", user.uid);
        const batch = writeBatch(db);

        batch.update(userRef, {
            role: "supplier",
            lastSecurityEventId: eventRef.id
        });

        batch.set(eventRef, {
            eventType: "role_changed",
            targetUid: user.uid,
            targetEmail: user.email || "",
            oldRole: user.role || "",
            newRole: "supplier",
            actorUid: adminUid,
            actorEmail: auth.currentUser.email || "",
            createdAt: serverTimestamp()
        });

        if (!await verifyAdminSession()) {
            throw new Error("تعذر تأكيد صلاحية المدير قبل التنفيذ.");
        }

        await batch.commit();

        showMessage(
            "تمت ترقية الحساب إلى مورد وتسجيل العملية أمنياً. على المستخدم فتح لوحة المورد وإكمال بياناته.",
            "success"
        );

        await loadWholesaleData();
        renderUserResults();

    } catch (error) {
        console.error(error);
        showMessage("تعذرت ترقية الحساب: " + error.message, "error");

    } finally {
        button.disabled = false;
        button.textContent = "ترقية الحساب إلى مورد";
    }
}

async function loadWholesaleData() {
    if (!verifyCurrentAdmin()) return;

    try {
        const [supplierSnap, productSnap, userSnap] = await Promise.all([
            getDocs(collection(db, "wholesaleSuppliers")),
            getDocs(collection(db, "wholesaleProducts")),
            getDocs(collection(db, "users"))
        ]);

        if (!verifyCurrentAdmin()) return;

        suppliers = supplierSnap.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        products = productSnap.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        users = userSnap.docs.map(item => ({
            uid: item.id,
            ...item.data()
        }));

        renderStats();
        renderSuppliers();
        renderProducts();
        renderUserResults();

    } catch (error) {
        console.error("Wholesale admin load error:", error);

        showMessage(
            "تعذر تحميل بيانات سوق الحلة. تحقق من صلاحيات قراءة مجموعات wholesaleSuppliers وwholesaleProducts: " +
            error.message,
            "error"
        );
    }
}

function bindEvents() {
    $("whUserSearch").addEventListener("input", renderUserResults);
    $("whSupplierSearch").addEventListener("input", renderSuppliers);
    $("whProductSearch").addEventListener("input", renderProducts);
    $("whRefreshButton").addEventListener("click", loadWholesaleData);

    $("whSupplierTabs").querySelectorAll("button").forEach(button => {
        button.addEventListener("click", () => {
            supplierFilter = button.dataset.filter;

            $("whSupplierTabs").querySelectorAll("button")
                .forEach(item =>
                    item.classList.toggle("active", item === button)
                );

            renderSuppliers();
        });
    });

    $("whProductTabs").querySelectorAll("button").forEach(button => {
        button.addEventListener("click", () => {
            productFilter = button.dataset.filter;

            $("whProductTabs").querySelectorAll("button")
                .forEach(item =>
                    item.classList.toggle("active", item === button)
                );

            renderProducts();
        });
    });
}

export async function init() {
    if (initialized || !verifyCurrentAdmin()) return;

    initialized = true;

    insertStyles();
    insertPanel();
    bindEvents();

    await loadWholesaleData();
}

onAuthStateChanged(auth, async user => {
    authorized = false;
    adminUid = null;
    initialized = false;

    if (!user) return;

    try {
        const snap = await getDoc(doc(db, "users", user.uid));

        if (auth.currentUser?.uid !== user.uid) return;

        if (!snap.exists() || snap.data().role !== "admin") return;

        adminUid = user.uid;
        authorized = true;

        await init();

    } catch (error) {
        console.error("Wholesale admin authorization error:", error);
    }
}); 
