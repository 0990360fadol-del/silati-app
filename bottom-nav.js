/* =========================================
   سِلّتي | نظام الحسابات والتنقل الموحد
   ========================================= */

(function () {
    "use strict";

    if (window.SilatiNavigationLoaded) return;
    window.SilatiNavigationLoaded = true;

    const ROLE_INFO = {
        admin: {
            name: "المدير",
            icon: "👑",
            color: "#e5b84b"
        },
        customer: {
            name: "الزبون",
            icon: "🛍️",
            color: "#087f5b"
        },
        merchant: {
            name: "التاجر",
            icon: "🏪",
            color: "#087f5b"
        },
        courier: {
            name: "المندوب",
            icon: "🛵",
            color: "#087f5b"
        }
    };

    let currentRole = null;
    let currentUser = null;
    let cartTimer = null;

    const PAGE = location.pathname.split("/").pop() || "index.html";

    /* =====================================
       التنسيقات
       ===================================== */

    function addStyles() {

        if (document.getElementById("silati-navigation-style")) return;

        const style = document.createElement("style");

        style.id = "silati-navigation-style";

        style.textContent = `
        .silati-account-badge {
            direction:rtl;
            display:flex;
            align-items:center;
            gap:11px;
            margin:10px 12px;
            padding:12px 15px;
            border-radius:15px;
            background:linear-gradient(120deg,#101b3d,#075b43);
            color:white;
            box-shadow:0 4px 13px rgba(0,0,0,.10);
            font-family:Arial,sans-serif;
            position:relative;
            z-index:10;
        }

        .silati-account-icon {
            width:39px;
            height:39px;
            border-radius:12px;
            background:#ffffff20;
            display:flex;
            align-items:center;
            justify-content:center;
            font-size:21px;
            flex-shrink:0;
        }

        .silati-account-info {
            flex:1;
            min-width:0;
        }

        .silati-account-name {
            font-size:14px;
            font-weight:bold;
            display:block;
            overflow:hidden;
            text-overflow:ellipsis;
            white-space:nowrap;
        }

        .silati-account-role {
            font-size:11px;
            opacity:.85;
            display:block;
            margin-top:4px;
        }

        .silati-account-status {
            font-size:10px;
            background:#ffffff20;
            padding:6px 9px;
            border-radius:20px;
            white-space:nowrap;
        }

        .silati-bottom-nav {
            position:fixed;
            bottom:0;
            left:0;
            right:0;
            z-index:9998;
            display:flex;
            justify-content:space-around;
            align-items:center;
            background:#fff;
            border-top:1px solid #e5ece8;
            box-shadow:0 -4px 18px rgba(0,0,0,.08);
            padding:9px 4px calc(9px + env(safe-area-inset-bottom));
            font-family:Arial,sans-serif;
            direction:rtl;
        }

        .silati-nav-item {
            flex:1;
            min-width:0;
            text-decoration:none;
            color:#7b8981;
            display:flex;
            flex-direction:column;
            align-items:center;
            justify-content:center;
            gap:4px;
            font-size:10px;
            position:relative;
            padding:5px 2px;
            transition:.2s;
        }

        .silati-nav-item .nav-icon {
            font-size:21px;
            line-height:1.2;
        }

        .silati-nav-item.active {
            color:#087f5b;
            font-weight:bold;
        }

        .silati-nav-item.active:before {
            content:"";
            position:absolute;
            top:-9px;
            width:25px;
            height:3px;
            border-radius:5px;
            background:#e5b84b;
        }

        .silati-cart-badge {
            position:absolute;
            top:-2px;
            right:calc(50% - 21px);
            min-width:17px;
            height:17px;
            padding:0 4px;
            border-radius:20px;
            background:#e53935;
            color:white;
            font-size:10px;
            display:flex;
            align-items:center;
            justify-content:center;
            font-weight:bold;
        }

        body {
            padding-bottom:calc(85px + env(safe-area-inset-bottom)) !important;
        }

        @media(max-width:360px) {
            .silati-nav-item {
                font-size:9px;
            }

            .silati-nav-item .nav-icon {
                font-size:19px;
            }
        }
        `;

        document.head.appendChild(style);
    }


    /* =====================================
       إنشاء شارة الحساب
       ===================================== */

    function createAccountBadge() {

        if (document.getElementById("silatiAccountBadge")) return;

        const badge = document.createElement("div");

        badge.id = "silatiAccountBadge";
        badge.className = "silati-account-badge";

        badge.innerHTML = `
            <div class="silati-account-icon">🔐</div>

            <div class="silati-account-info">
                <span class="silati-account-name">
                    جارٍ التحقق من الحساب...
                </span>

                <span class="silati-account-role">
                    نظام حسابات سِلّتي
                </span>
            </div>

            <span class="silati-account-status">
                تحقق
            </span>
        `;

        const header = document.querySelector("header");

        if (header) {
            header.insertAdjacentElement("afterend", badge);
        } else {
            document.body.insertBefore(badge, document.body.firstChild);
        }
    }


    /* =====================================
       تحديث شارة الحساب
       ===================================== */

    function updateAccountBadge(user, role, userData) {

        const badge = document.getElementById("silatiAccountBadge");

        if (!badge) return;

        const name =
            userData?.name ||
            userData?.fullName ||
            userData?.displayName ||
            user?.displayName ||
            (user?.email ? user.email.split("@")[0] : "مستخدم");

        if (!user) {

            badge.querySelector(".silati-account-icon").textContent = "👤";

            badge.querySelector(".silati-account-name").textContent =
                "زائر";

            badge.querySelector(".silati-account-role").textContent =
                "لم يتم تسجيل الدخول";

            badge.querySelector(".silati-account-status").textContent =
                "زائر";

            return;
        }

        const info = ROLE_INFO[role];

        if (!info) {

            badge.querySelector(".silati-account-icon").textContent = "⚠️";

            badge.querySelector(".silati-account-name").textContent = name;

            badge.querySelector(".silati-account-role").textContent =
                "حساب غير معتمد";

            badge.querySelector(".silati-account-status").textContent =
                "غير معروف";

            return;
        }

        badge.querySelector(".silati-account-icon").textContent =
            info.icon;

        badge.querySelector(".silati-account-name").textContent =
            name;

        badge.querySelector(".silati-account-role").textContent =
            "نوع الحساب: " + info.name;

        badge.querySelector(".silati-account-status").textContent =
            "مسجل";
    }


    /* =====================================
       روابط التنقل حسب الدور
       ===================================== */

    function getNavigationItems(role) {

        if (role === "admin") {
            return [
                ["index.html", "🏠", "الرئيسية"],
                ["admin.html", "👑", "الإدارة"],
                ["my-orders.html", "📦", "الطلبات"],
                ["login.html", "👤", "الحساب"]
            ];
        }

        if (role === "merchant") {
            return [
                ["index.html", "🏠", "الرئيسية"],
                ["merchant.html", "🏪", "متجري"],
                ["my-orders.html", "📦", "الطلبات"],
                ["login.html", "👤", "الحساب"]
            ];
        }

        if (role === "courier") {
            return [
                ["index.html", "🏠", "الرئيسية"],
                ["delivery.html", "🛵", "التوصيل"],
                ["my-orders.html", "📦", "طلباتي"],
                ["login.html", "👤", "الحساب"]
            ];
        }

        if (role === "customer") {
            return [
                ["index.html", "🏠", "الرئيسية"],
                ["stores.html", "🏪", "المتاجر"],
                ["cart.html", "🛒", "السلة"],
                ["my-orders.html", "📦", "طلباتي"],
                ["login.html", "👤", "حسابي"]
            ];
        }

        return [
            ["index.html", "🏠", "الرئيسية"],
            ["stores.html", "🏪", "المتاجر"],
            ["cart.html", "🛒", "السلة"],
            ["login.html", "👤", "تسجيل الدخول"]
        ];
    }


    /* =====================================
       عداد السلة
       ===================================== */

    function getCartCount() {

        try {

            const cart = JSON.parse(
                localStorage.getItem("silatiCart") || "[]"
            );

            if (!Array.isArray(cart)) return 0;

            return cart.reduce((sum, item) => {

                const quantity = Number(item.quantity);

                return sum +
                    (Number.isFinite(quantity) && quantity > 0
                        ? quantity
                        : 0);

            }, 0);

        } catch (error) {

            return 0;
        }
    }


    function updateCartBadge() {

        const badge = document.getElementById("silatiCartBadge");

        if (!badge) return;

        const count = getCartCount();

        badge.textContent = count > 99 ? "99+" : count;

        badge.style.display = count > 0 ? "flex" : "none";
    }

    window.updateSilatiCartBadge = updateCartBadge;


    /* =====================================
       إنشاء شريط التنقل
       ===================================== */

    function createNavigation(role) {

        const oldNav = document.querySelector(".silati-bottom-nav");

        if (oldNav) oldNav.remove();

        const nav = document.createElement("nav");

        nav.className = "silati-bottom-nav";

        nav.setAttribute("aria-label", "التنقل الرئيسي");

        const items = getNavigationItems(role);

        items.forEach(item => {

            const [url, icon, label] = item;

            const link = document.createElement("a");

            link.href = url;

            link.className = "silati-nav-item";

            const currentPage = PAGE || "index.html";

            if (
                currentPage === url ||
                (currentPage === "" && url === "index.html")
            ) {
                link.classList.add("active");
            }

            const iconElement = document.createElement("span");

            iconElement.className = "nav-icon";
            iconElement.textContent = icon;

            const textElement = document.createElement("span");

            textElement.textContent = label;

            link.append(iconElement, textElement);

            if (url === "cart.html") {

                const badge = document.createElement("span");

                badge.id = "silatiCartBadge";
                badge.className = "silati-cart-badge";

                link.appendChild(badge);
            }

            nav.appendChild(link);
        });

        document.body.appendChild(nav);

        updateCartBadge();
    }


    /* =====================================
       تحميل هوية الحساب من Firebase
       ===================================== */

    async function initializeAccountSystem() {

        addStyles();

        createAccountBadge();

        try {

            const firebase = await import("./firebase.js");

            const authModule = await import(
                "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js"
            );

            const firestore = await import(
                "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js"
            );

            authModule.onAuthStateChanged(
                firebase.auth,
                async user => {

                    currentUser = user;
                    currentRole = null;

                    if (!user) {

                        updateAccountBadge(null, null, null);

                        createNavigation(null);

                        return;
                    }

                    try {

                        const userRef = firestore.doc(
                            firebase.db,
                            "users",
                            user.uid
                        );

                        const userSnapshot = await firestore.getDoc(userRef);

                        if (!userSnapshot.exists()) {

                            updateAccountBadge(user, null, null);

                            createNavigation(null);

                            return;
                        }

                        const userData = userSnapshot.data();

                        const role = userData.role;

                        if (!ROLE_INFO[role]) {

                            updateAccountBadge(user, null, userData);

                            createNavigation(null);

                            return;
                        }

                        currentRole = role;

                        updateAccountBadge(
                            user,
                            role,
                            userData
                        );

                        createNavigation(role);

                    } catch (error) {

                        console.error(
                            "خطأ تحميل بيانات الحساب:",
                            error
                        );

                        updateAccountBadge(user, null, null);

                        createNavigation(null);
                    }
                }
            );

        } catch (error) {

            console.error(
                "تعذر تشغيل نظام حسابات سِلّتي:",
                error
            );

            updateAccountBadge(null, null, null);

            createNavigation(null);
        }
    }


    /* =====================================
       مراقبة تغييرات السلة
       ===================================== */

    function startCartMonitoring() {

        window.addEventListener("storage", updateCartBadge);

        window.addEventListener("pageshow", updateCartBadge);

        window.addEventListener("focus", updateCartBadge);

        if (cartTimer) {
            clearInterval(cartTimer);
        }

        cartTimer = setInterval(updateCartBadge, 1500);
    }


    /* =====================================
       التشغيل
       ===================================== */

    function start() {

        if (!document.body) return;

        initializeAccountSystem();

        startCartMonitoring();
    }


    if (document.readyState === "loading") {

        document.addEventListener("DOMContentLoaded", start);

    } else {

        start();
    }

})(); 
