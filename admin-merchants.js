import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  updateDoc,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";


const MerchantAdmin = (() => {

  let stores = [];
  let merchants = [];
  let ready = false;
  let currentAdmin = null;
  let verificationVersion = 0;
  let busy = false;

  const ACTIVE = "active";
  const PAUSED = "paused";

  const $ = id => document.getElementById(id);


  // =====================================
  // حماية النصوص قبل عرضها في الصفحة
  // =====================================

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }


  // =====================================
  // تصميم لوحة الإدارة
  // =====================================

  const style = document.createElement("style");

  style.textContent = `
    #merchantAdminButton{
      display:none;
      position:fixed;
      bottom:90px;
      right:15px;
      z-index:9998;
      background:#075b43;
      color:white;
      border:0;
      border-radius:30px;
      padding:14px 19px;
      font-size:14px;
      font-weight:bold;
      box-shadow:0 5px 18px #0003;
      cursor:pointer
    }

    #merchantAdminPanel{
      display:none;
      position:fixed;
      inset:0;
      z-index:9999;
      background:#f1f5f3;
      overflow-y:auto;
      font-family:Arial,sans-serif;
      color:#26332e
    }

    #merchantAdminPanel *{
      box-sizing:border-box
    }

    .ma-header{
      background:linear-gradient(135deg,#06432f,#087f5b);
      color:white;
      padding:22px 16px;
      position:sticky;
      top:0;
      z-index:5
    }

    .ma-header-inner{
      max-width:950px;
      margin:auto;
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:10px
    }

    .ma-header h2{
      margin:0;
      font-size:19px
    }

    .ma-close{
      background:#ffffff25;
      color:white;
      border:1px solid #ffffff55;
      border-radius:9px;
      padding:10px 15px;
      cursor:pointer
    }

    .ma-container{
      max-width:950px;
      margin:20px auto;
      padding:0 13px 35px
    }

    .ma-card{
      background:white;
      border-radius:15px;
      padding:17px;
      margin-bottom:14px;
      box-shadow:0 3px 13px #00000009
    }

    .ma-stats{
      display:grid;
      grid-template-columns:repeat(2,1fr);
      gap:10px
    }

    .ma-stat{
      background:#f7faf8;
      border:1px solid #e5eee8;
      padding:14px;
      border-radius:12px
    }

    .ma-stat span{
      display:block;
      color:#718078;
      font-size:12px
    }

    .ma-stat strong{
      display:block;
      color:#075b43;
      font-size:23px;
      margin-top:7px
    }

    .ma-search{
      width:100%;
      padding:13px;
      border:1px solid #dce7e0;
      border-radius:10px;
      font-size:15px;
      margin:12px 0;
      outline-color:#087f5b
    }

    .ma-store{
      border:1px solid #e5ece8;
      border-radius:13px;
      padding:15px;
      margin:12px 0;
      background:#fff
    }

    .ma-store h3{
      color:#075b43;
      margin:0 0 10px;
      font-size:17px
    }

    .ma-info{
      font-size:13px;
      line-height:2;
      color:#53645b;
      overflow-wrap:anywhere
    }

    .ma-badge{
      display:inline-block;
      background:#e8f5ee;
      color:#087f5b;
      border-radius:20px;
      padding:6px 11px;
      font-size:12px;
      margin:5px 3px;
      font-weight:bold
    }

    .ma-status-active{
      background:#e1f5e9;
      color:#087f45
    }

    .ma-status-paused{
      background:#ffebeb;
      color:#bd2525
    }

    .ma-reason{
      background:#fff8e8;
      color:#80621d;
      border-radius:9px;
      padding:10px;
      margin-top:8px;
      font-size:12px;
      line-height:1.8
    }

    .ma-button{
      border:0;
      border-radius:9px;
      padding:11px 14px;
      cursor:pointer;
      font-size:13px;
      margin:6px 3px 0 0;
      font-weight:bold
    }

    .ma-edit{
      background:#087f5b;
      color:white
    }

    .ma-refresh{
      background:#e8f5ee;
      color:#075b43
    }

    .ma-pause{
      background:#ffeded;
      color:#bd2525
    }

    .ma-activate{
      background:#e1f5e9;
      color:#087f45
    }

    .ma-transfer{
      background:#fff3d5;
      color:#795300;
      border:1px solid #f0d58c
    }

    .ma-button:disabled{
      opacity:.55;
      cursor:not-allowed
    }

    .ma-message{
      padding:13px;
      background:#e8f5ee;
      color:#075b43;
      border-radius:9px;
      margin:12px 0;
      line-height:1.8;
      font-size:13px
    }

    .ma-empty{
      text-align:center;
      color:#718078;
      padding:25px
    }

    .ma-modal{
      display:none;
      position:fixed;
      inset:0;
      z-index:10001;
      background:#0008;
      align-items:center;
      justify-content:center;
      padding:15px
    }

    .ma-modal-box{
      width:100%;
      max-width:430px;
      background:white;
      padding:20px;
      border-radius:15px;
      max-height:90vh;
      overflow:auto
    }

    .ma-modal-box h3{
      color:#075b43;
      margin-top:0
    }

    .ma-modal-box label{
      display:block;
      font-size:13px;
      margin-top:12px
    }

    .ma-modal-box input,
    .ma-modal-box select{
      width:100%;
      padding:12px;
      border:1px solid #ddd;
      border-radius:8px;
      margin-top:6px;
      font-size:15px;
      background:white;
      font-family:inherit
    }

    @media(min-width:650px){
      .ma-stats{
        grid-template-columns:repeat(4,1fr)
      }
    }
  `;

  document.head.appendChild(style);


  // =====================================
  // إنشاء عناصر لوحة الإدارة
  // =====================================

  document.body.insertAdjacentHTML("beforeend", `

    <button id="merchantAdminButton" type="button">
      🏪 إدارة التجار
    </button>

    <section id="merchantAdminPanel" aria-hidden="true">

      <header class="ma-header">
        <div class="ma-header-inner">

          <div>
            <h2>🏪 إدارة التجار والمتاجر</h2>
            <small>مركز إدارة متاجر سِلّتي</small>
          </div>

          <button class="ma-close" id="maClose" type="button">
            إغلاق ✕
          </button>

        </div>
      </header>

      <main class="ma-container">

        <div class="ma-card">

          <h3>نظرة عامة</h3>

          <div class="ma-stats">

            <div class="ma-stat">
              <span>إجمالي المتاجر</span>
              <strong id="maStoreCount">0</strong>
            </div>

            <div class="ma-stat">
              <span>التجار أصحاب المتاجر</span>
              <strong id="maMerchantCount">0</strong>
            </div>

            <div class="ma-stat">
              <span>متاجر نشطة</span>
              <strong id="maActiveCount">0</strong>
            </div>

            <div class="ma-stat">
              <span>متاجر موقوفة</span>
              <strong id="maPausedCount">0</strong>
            </div>

          </div>

        </div>


        <div class="ma-card">

          <h3>قائمة المتاجر</h3>

          <input
            id="maSearch"
            class="ma-search"
            placeholder="ابحث باسم المتجر أو التاجر أو المنطقة..."
          >

          <button
            class="ma-button ma-refresh"
            id="maRefresh"
            type="button"
          >
            🔄 تحديث البيانات
          </button>

          <div id="maMessage"></div>

          <div id="maStoresList">
            <div class="ma-empty">بانتظار التحقق...</div>
          </div>

        </div>

      </main>

    </section>


    <div class="ma-modal" id="maEditModal">

      <div class="ma-modal-box">

        <h3>تعديل بيانات المتجر</h3>

        <input type="hidden" id="maEditId">

        <label>اسم المتجر</label>
        <input id="maEditName">

        <label>نوع النشاط</label>

        <select id="maEditType">
          <option>بقالة</option>
          <option>خضروات وفواكه</option>
          <option>مخبوزات</option>
          <option>حلويات</option>
          <option>مطاعم</option>
          <option>عصائر ومشروبات</option>
          <option>أخرى</option>
        </select>

        <label>المنطقة</label>

        <select id="maEditRegion">
          <option>الحاج يوسف</option>
          <option>الوحدة</option>
          <option>دار السلام</option>
          <option>الفيحاء</option>
          <option>المايقوما</option>
          <option>حي النصر</option>
          <option>سوبا</option>
          <option>عد بابكر</option>
          <option>الشقلة</option>
          <option>أم ضوابان</option>
          <option>منطقة أخرى بشرق النيل</option>
        </select>

        <button
          class="ma-button ma-edit"
          id="maSave"
          type="button"
        >
          حفظ التعديلات
        </button>

        <button
          class="ma-button ma-refresh"
          id="maCancel"
          type="button"
        >
          إلغاء
        </button>

      </div>

    </div>

  `);


  // =====================================
  // وظائف عامة
  // =====================================

  function getStatus(store) {
    return store.status === PAUSED ? PAUSED : ACTIVE;
  }


  function getMarketId(store) {
    return store.marketId || "local";
  }


  function marketName(marketId) {

    if (marketId === "local") return "سوق الحلة";

    if (marketId === "clothing") return "سوق الملابس";

    if (marketId === "electronics") return "سوق الإلكترونيات";

    return "سوق آخر";
  }


  function message(text, error = false) {

    const target = $("maMessage");

    if (!target) return;

    target.replaceChildren();

    const box = document.createElement("div");

    box.className = "ma-message";

    box.style.background = error ? "#fbeaea" : "#e8f5ee";

    box.style.color = error ? "#a53f3f" : "#075b43";

    box.textContent = text;

    target.appendChild(box);
  }


  // =====================================
  // التحقق من صلاحية المدير
  // =====================================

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


  function getMerchant(uid) {

    return merchants.find(item => item.uid === uid)?.data || null;
  }


  function merchantName(user) {

    if (!user) return "بيانات الحساب غير متاحة";

    return (
      user.name ||
      user.fullName ||
      user.displayName ||
      user.email ||
      "اسم غير مسجل"
    );
  }


  // =====================================
  // تحميل بيانات المتاجر
  // =====================================

  async function loadData() {

    const admin = await verifyAdmin();

    if (!admin) {
      resetSession();
      return;
    }

    $("maStoresList").innerHTML =
      '<div class="ma-empty">جارٍ تحميل المتاجر...</div>';

    try {

      const snapshot = await getDocs(collection(db, "stores"));

      if (!isCurrentAdmin(admin.uid)) return;

      const loadedStores = snapshot.docs.map(item => ({
        ...item.data(),
        id: item.id
      }));

      const ownerIds = [
        ...new Set(
          loadedStores
            .map(store => store.ownerUid)
            .filter(Boolean)
        )
      ];

      const ownerResults = await Promise.all(

        ownerIds.map(async uid => {

          try {

            const userSnapshot = await getDoc(doc(db, "users", uid));

            return {
              uid,
              data: userSnapshot.exists()
                ? userSnapshot.data()
                : null
            };

          } catch (error) {

            console.error(
              "تعذر قراءة بيانات التاجر:",
              uid,
              error
            );

            return {
              uid,
              data: null
            };
          }

        })

      );

      if (!isCurrentAdmin(admin.uid)) return;

      stores = loadedStores;

      merchants = ownerResults;

      ready = true;

      renderStats();

      renderStores();

      message("تم تحميل بيانات المتاجر من Firebase بنجاح 💚");

    } catch (error) {

      console.error("Merchant admin load error:", error);

      message(
        "تعذر تحميل المتاجر: " + (error.code || error.message),
        true
      );

    }
  }


  // =====================================
  // الإحصائيات
  // =====================================

  function renderStats() {

    $("maStoreCount").textContent = stores.length;

    $("maMerchantCount").textContent =
      new Set(
        stores.map(s => s.ownerUid).filter(Boolean)
      ).size;

    $("maActiveCount").textContent =
      stores.filter(s => getStatus(s) === ACTIVE).length;

    $("maPausedCount").textContent =
      stores.filter(s => getStatus(s) === PAUSED).length;
  }


  // =====================================
  // عرض المتاجر
  // =====================================

  function renderStores() {

    const container = $("maStoresList");

    if (
      !container ||
      !currentAdmin ||
      !isCurrentAdmin(currentAdmin.uid)
    ) return;

    const search = $("maSearch").value.trim().toLowerCase();

    const filtered = stores.filter(store => {

      const user = getMerchant(store.ownerUid);

      return [
        store.name,
        store.type,
        store.region,
        store.ownerUid,
        merchantName(user),
        user?.phone,
        user?.email
      ]
        .join(" ")
        .toLowerCase()
        .includes(search);

    });


    if (!filtered.length) {

      container.innerHTML =
        '<div class="ma-empty">لا توجد متاجر مطابقة للبحث.</div>';

      return;
    }


    container.innerHTML = filtered.map(store => {

      const user = getMerchant(store.ownerUid);

      const active = getStatus(store) === ACTIVE;

      const marketId = getMarketId(store);

      const badge = active

        ? '<span class="ma-badge ma-status-active">● نشط</span>'

        : '<span class="ma-badge ma-status-paused">● موقوف مؤقتاً</span>';


      const reason = !active && store.pauseReason

        ? `
          <div class="ma-reason">
            <strong>سبب الإيقاف:</strong>
            ${escapeHTML(store.pauseReason)}
          </div>
        `

        : "";


      const action = active

        ? `
          <button
            class="ma-button ma-pause"
            data-pause="${escapeHTML(store.id)}"
            type="button"
          >
            ⏸️ إيقاف المتجر
          </button>
        `

        : `
          <button
            class="ma-button ma-activate"
            data-activate="${escapeHTML(store.id)}"
            type="button"
          >
            ✅ إعادة تفعيل المتجر
          </button>
        `;


      // زر النقل يظهر فقط للمتاجر التابعة لسوق الحلة

      const transferButton = marketId === "local"

        ? `
          <button
            class="ma-button ma-transfer"
            data-transfer="${escapeHTML(store.id)}"
            type="button"
          >
            👕 نقل إلى سوق الملابس
          </button>
        `

        : "";


      return `

        <article class="ma-store">

          <h3>
            🏪 ${escapeHTML(store.name || "متجر بلا اسم")}
          </h3>

          <div class="ma-info">

            <div>
              <strong>نوع النشاط:</strong>
              ${escapeHTML(store.type || "غير محدد")}
            </div>

            <div>
              <strong>المنطقة:</strong>
              ${escapeHTML(store.region || "غير محددة")}
            </div>

            <div>
              <strong>السوق الحالي:</strong>
              ${escapeHTML(marketName(marketId))}
            </div>

            <div>
              <strong>صاحب المتجر:</strong>
              ${escapeHTML(merchantName(user))}
            </div>

            <div>
              <strong>هاتف الحساب:</strong>
              ${escapeHTML(user?.phone || "غير متوفر")}
            </div>

            <div>
              <strong>البريد:</strong>
              ${escapeHTML(user?.email || "غير متوفر")}
            </div>

            <div>
              <strong>معرّف صاحب المتجر:</strong>
              ${escapeHTML(store.ownerUid || "غير مرتبط")}
            </div>

            <div>
              <strong>معرّف المتجر:</strong>
              ${escapeHTML(store.id)}
            </div>

          </div>

          ${badge}

          ${reason}

          <div>

            <button
              class="ma-button ma-edit"
              data-edit="${escapeHTML(store.id)}"
              type="button"
            >
              ✏️ تعديل بيانات المتجر
            </button>

            ${action}

            ${transferButton}

          </div>

        </article>

      `;

    }).join("");


    container.querySelectorAll("[data-edit]").forEach(button =>

      button.addEventListener("click", () =>

        openEditor(button.dataset.edit)

      )

    );


    container.querySelectorAll("[data-pause]").forEach(button =>

      button.addEventListener("click", () =>

        pauseStore(button.dataset.pause)

      )

    );


    container.querySelectorAll("[data-activate]").forEach(button =>

      button.addEventListener("click", () =>

        activateStore(button.dataset.activate)

      )

    );


    container.querySelectorAll("[data-transfer]").forEach(button =>

      button.addEventListener("click", () =>

        transferStoreToClothing(button.dataset.transfer)

      )

    );

  }


  // =====================================
  // تعديل بيانات المتجر
  // =====================================

  function openEditor(id) {

    if (!currentAdmin || !isCurrentAdmin(currentAdmin.uid)) return;

    const store = stores.find(item => item.id === id);

    if (!store) return;

    $("maEditId").value = store.id;

    $("maEditName").value = store.name || "";

    $("maEditType").value = store.type || "أخرى";

    $("maEditRegion").value =
      store.region || "منطقة أخرى بشرق النيل";

    $("maEditModal").style.display = "flex";
  }


  async function saveStore() {

    if (busy) return;

    busy = true;

    const button = $("maSave");

    try {

      const admin = await verifyAdmin();

      if (!admin) throw new Error("admin-verification-failed");

      const id = $("maEditId").value;

      const name = $("maEditName").value.trim();

      const type = $("maEditType").value;

      const region = $("maEditRegion").value;


      if (!id || !name || !type || !region) {

        alert("يرجى إكمال بيانات المتجر.");

        return;
      }


      const store = stores.find(item => item.id === id);

      if (!store) {

        alert("لم يتم العثور على المتجر.");

        return;
      }


      button.disabled = true;

      button.textContent = "جارٍ الحفظ...";


      const freshAdmin = await verifyAdmin();

      if (!freshAdmin || freshAdmin.uid !== admin.uid) {

        throw new Error("admin-session-changed");
      }


      await updateDoc(doc(db, "stores", id), {

        name,
        type,
        region,
        updatedAt: serverTimestamp()

      });


      if (!isCurrentAdmin(admin.uid)) return;


      store.name = name;

      store.type = type;

      store.region = region;

      $("maEditModal").style.display = "none";

      renderStats();

      renderStores();

      message("تم تحديث بيانات المتجر بنجاح 💚");

    } catch (error) {

      console.error(error);

      alert(
        "تعذر تحديث المتجر: " +
        (error.code || error.message)
      );

    } finally {

      busy = false;

      button.disabled = false;

      button.textContent = "حفظ التعديلات";
    }

  }


  // =====================================
  // نقل المتجر إلى سوق الملابس
  // =====================================

  async function transferStoreToClothing(id) {

    if (busy) return;

    const store = stores.find(item => item.id === id);

    if (!store) {

      alert("لم يتم العثور على المتجر.");

      return;
    }


    if (getMarketId(store) !== "local") {

      alert("هذا المتجر ليس تابعاً لسوق الحلة.");

      return;
    }


    const confirmation = confirm(

      `تنبيه مهم:

سيتم نقل المتجر التالي:

${store.name || "متجر بلا اسم"}

من سوق الحلة إلى سوق الملابس.

سيتم تحديث سوق جميع منتجات هذا المتجر أيضاً.

لن يتم تغيير:
- صاحب المتجر.
- بيانات التاجر.
- الطلبات السابقة.
- بقية المتاجر.

هل أنت متأكد من تنفيذ النقل؟`

    );


    if (!confirmation) return;


    busy = true;

    try {

      // التحقق من المدير

      const admin = await verifyAdmin();

      if (!admin) {

        throw new Error("admin-verification-failed");
      }


      message("جارٍ التحقق من السوق والمنتجات...");


      // قراءة وثيقة المتجر من Firebase من جديد

      const storeRef = doc(db, "stores", id);

      const freshStoreSnapshot = await getDoc(storeRef);

      if (!freshStoreSnapshot.exists()) {

        throw new Error("store-not-found");
      }


      const freshStore = freshStoreSnapshot.data();

      const oldMarketId = freshStore.marketId || "local";


      if (oldMarketId !== "local") {

        throw new Error("store-market-already-changed");
      }


      // التأكد من وجود سوق الملابس وأنه نشط

      const clothingMarketSnapshot = await getDoc(
        doc(db, "markets", "clothing")
      );


      if (!clothingMarketSnapshot.exists()) {

        throw new Error("clothing-market-not-found");
      }


      if (clothingMarketSnapshot.data().status !== "active") {

        throw new Error("clothing-market-not-active");
      }


      // جلب جميع منتجات المتجر

      const productsQuery = query(

        collection(db, "products"),

        where("storeId", "==", id)

      );


      const productsSnapshot = await getDocs(productsQuery);

      const productsCount = productsSnapshot.size;


      // الحد الآمن:
      // المتجر 1 + سجل الأمان 1 + المنتجات 498 = 500

      if (productsCount > 498) {

        throw new Error("too-many-products");
      }


      if (
        !confirm(
          `تم العثور على ${productsCount} منتجاً لهذا المتجر.

سيتم نقل المتجر وجميع هذه المنتجات إلى سوق الملابس في عملية واحدة.

هل تريد المتابعة؟`
        )
      ) {

        return;
      }


      message(
        `جارٍ تجهيز نقل المتجر و${productsCount} منتجاً...`
      );


      // إنشاء دفعة واحدة تشمل المتجر والمنتجات وسجل الأمان

      const batch = writeBatch(db);

      const eventRef = doc(collection(db, "securityEvents"));


      // تحديث وثيقة المتجر

      batch.update(storeRef, {

        marketId: "clothing",

        updatedAt: serverTimestamp(),

        lastSecurityEventId: eventRef.id

      });


      // تحديث سوق جميع المنتجات التابعة للمتجر

      productsSnapshot.docs.forEach(productDoc => {

        batch.update(productDoc.ref, {

          marketId: "clothing"

        });

      });


      // إنشاء سجل أمني للعملية

      batch.set(eventRef, {

        eventType: "store_market_changed",

        storeId: id,

        storeName: freshStore.name || "",

        oldMarketId,

        newMarketId: "clothing",

        actorUid: admin.uid,

        actorEmail: admin.email || "",

        createdAt: serverTimestamp()

      });


      // إعادة التحقق من صلاحية المدير قبل التنفيذ

      const freshAdmin = await verifyAdmin();

      if (!freshAdmin || freshAdmin.uid !== admin.uid) {

        throw new Error("admin-session-changed");
      }


      // تنفيذ جميع التغييرات دفعة واحدة

      await batch.commit();


      if (!isCurrentAdmin(admin.uid)) return;


      // تحديث البيانات المعروضة محلياً بعد نجاح Firebase

      store.marketId = "clothing";

      store.updatedAt = new Date();


      renderStats();

      renderStores();


      message(

        `تم نقل متجر "${store.name}" وجميع منتجاته (${productsCount}) إلى سوق الملابس بنجاح. وتم تسجيل العملية في مركز الأمان. 💚`

      );


      alert(

        "تم النقل بنجاح! 💚\n\n" +

        "المتجر: " + (store.name || "متجر بلا اسم") + "\n" +

        "عدد المنتجات: " + productsCount + "\n" +

        "السوق الجديد: سوق الملابس"

      );


    } catch (error) {

      console.error("Store market transfer error:", error);


      const errors = {

        "admin-verification-failed":
          "تعذر التحقق من صلاحية المدير.",

        "store-not-found":
          "لم يتم العثور على المتجر في قاعدة البيانات.",

        "store-market-already-changed":
          "تم تغيير سوق هذا المتجر مسبقاً. حدّث البيانات أولاً.",

        "clothing-market-not-found":
          "وثيقة سوق الملابس غير موجودة في قاعدة البيانات.",

        "clothing-market-not-active":
          "سوق الملابس غير نشط حالياً.",

        "too-many-products":
          "عدد المنتجات يتجاوز الحد الآمن للنقل. لم يتم تنفيذ أي تغيير.",

        "admin-session-changed":
          "تغيرت جلسة المدير. أعد تسجيل الدخول وحاول مجدداً."

      };


      if (error.code === "permission-denied") {

        alert(
          "رفضت قواعد Firestore عملية النقل.\n\n" +
          "لم يتم تنفيذ الدفعة. راجع صلاحيات stores وsecurityEvents."
        );

      } else {

        alert(
          errors[error.message] ||
          (
            "تعذر نقل المتجر: " +
            (error.code || error.message)
          )
        );

      }


      message(
        "لم تكتمل عملية النقل. لم يتم اعتماد التغييرات.",
        true
      );


    } finally {

      busy = false;

    }

  }


  // =====================================
  // إيقاف المتجر وإعادة تفعيله
  // =====================================

  async function pauseStore(id) {

    const admin = await verifyAdmin();

    if (!admin) return resetSession();

    const store = stores.find(item => item.id === id);

    if (!store) return;


    const reason = prompt(
      `اكتب سبب إيقاف متجر "${store.name || ""}":`
    );

    if (reason === null) return;

    if (!reason.trim()) {

      return alert("يجب كتابة سبب الإيقاف.");
    }


    if (
      !confirm(
        `هل أنت متأكد من إيقاف متجر "${store.name || ""}"؟`
      )
    ) return;


    await changeStatus(store, PAUSED, reason.trim());

  }


  async function activateStore(id) {

    const admin = await verifyAdmin();

    if (!admin) return resetSession();

    const store = stores.find(item => item.id === id);

    if (!store) return;


    if (
      !confirm(
        `هل تريد إعادة تفعيل متجر "${store.name || ""}"؟`
      )
    ) return;


    await changeStatus(store, ACTIVE, "");

  }


  async function changeStatus(store, newStatus, reason) {

    if (busy) return;

    busy = true;

    try {

      const admin = await verifyAdmin();

      if (!admin) throw new Error("admin-verification-failed");


      const oldStatus = getStatus(store);


      if (oldStatus === newStatus) {

        alert("المتجر يحمل هذه الحالة بالفعل.");

        return;
      }


      const batch = writeBatch(db);

      const eventRef = doc(collection(db, "securityEvents"));


      batch.update(doc(db, "stores", store.id), {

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


      const freshAdmin = await verifyAdmin();

      if (!freshAdmin || freshAdmin.uid !== admin.uid) {

        throw new Error("admin-session-changed");
      }


      await batch.commit();


      if (!isCurrentAdmin(admin.uid)) return;


      store.status = newStatus;

      store.pauseReason = reason;


      renderStats();

      renderStores();


      message(

        newStatus === PAUSED

          ? "تم إيقاف المتجر وتسجيل العملية في مركز الأمان بنجاح."

          : "تمت إعادة تفعيل المتجر وتسجيل العملية في مركز الأمان بنجاح."

      );


    } catch (error) {

      console.error("Store status error:", error);


      alert(

        error.code === "permission-denied"

          ? "رفضت قواعد Firestore العملية. لم يتم تغيير حالة المتجر."

          : "تعذر تغيير حالة المتجر: " +
            (error.code || error.message)

      );


    } finally {

      busy = false;

    }

  }


  // =====================================
  // فتح وإغلاق اللوحة
  // =====================================

  function open() {

    if (!currentAdmin || !isCurrentAdmin(currentAdmin.uid)) return;

    $("merchantAdminPanel").style.display = "block";

    $("merchantAdminPanel").setAttribute("aria-hidden", "false");

    if (!ready) loadData();

  }


  function close() {

    $("merchantAdminPanel").style.display = "none";

    $("merchantAdminPanel").setAttribute("aria-hidden", "true");

    $("maEditModal").style.display = "none";

  }


  // =====================================
  // إعادة ضبط الجلسة
  // =====================================

  function resetSession() {

    currentAdmin = null;

    ready = false;

    stores = [];

    merchants = [];

    busy = false;

    close();

    $("merchantAdminButton").style.display = "none";

    $("maStoresList").innerHTML =
      '<div class="ma-empty">بانتظار التحقق من صلاحية المدير...</div>';

  }


  // =====================================
  // تشغيل لوحة الإدارة
  // =====================================

  function start() {

    $("merchantAdminButton").addEventListener("click", open);

    $("maClose").addEventListener("click", close);


    $("maRefresh").addEventListener("click", async () => {

      const admin = await verifyAdmin();

      if (!admin) return resetSession();

      ready = false;

      await loadData();

    });


    $("maSearch").addEventListener("input", renderStores);

    $("maSave").addEventListener("click", saveStore);


    $("maCancel").addEventListener("click", () => {

      $("maEditModal").style.display = "none";

    });


    $("maEditModal").addEventListener("click", event => {

      if (event.target === $("maEditModal")) {

        $("maEditModal").style.display = "none";

      }

    });


    onAuthStateChanged(auth, async user => {

      const version = ++verificationVersion;

      resetSession();

      if (!user) return;


      try {

        const snapshot = await getDoc(
          doc(db, "users", user.uid)
        );


        if (
          version !== verificationVersion ||
          !auth.currentUser ||
          auth.currentUser.uid !== user.uid
        ) return;


        if (
          !snapshot.exists() ||
          snapshot.data().role !== "admin"
        ) return;


        currentAdmin = user;

        $("merchantAdminButton").style.display = "block";


      } catch (error) {

        console.error(
          "تعذر التحقق من صلاحية المدير:",
          error
        );

        resetSession();

      }

    });

  }


  return { start };

})();


MerchantAdmin.start();
