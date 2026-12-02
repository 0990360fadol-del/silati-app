/* =====================================
   سِلّتي | نوافذ التأكيد والتنبيهات
===================================== */

(function () {
    "use strict";

    if (window.SilatiDialogs) return;

    const style = document.createElement("style");

    style.textContent = `
    .sd-overlay {
        position: fixed;
        inset: 0;
        z-index: 2000000;
        background: rgba(10,25,20,.62);
        backdrop-filter: blur(5px);
        display: grid;
        place-items: center;
        padding: 18px;
        direction: rtl;
        font-family: Tahoma, Arial, sans-serif;
        animation: sdFade .2s ease;
    }

    .sd-box {
        width: min(420px,100%);
        background: #fff;
        border-radius: 24px;
        padding: 25px 21px 20px;
        text-align: center;
        box-shadow: 0 20px 65px #0004;
        animation: sdIn .3s ease;
    }

    .sd-logo {
        width: 65px;
        height: 65px;
        border-radius: 20px;
        margin: 0 auto 14px;
        background: #e8f5ee;
        color: #087f5b;
        display: grid;
        place-items: center;
        font-size: 32px;
    }

    .sd-box h3 {
        color: #075b43;
        margin: 8px 0 12px;
        font-size: 21px;
    }

    .sd-message {
        color: #58675f;
        font-size: 14px;
        line-height: 2;
        white-space: pre-line;
        overflow-wrap: anywhere;
        margin-bottom: 23px;
    }

    .sd-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
    }

    .sd-actions button {
        border: 0;
        border-radius: 12px;
        padding: 13px 8px;
        font-size: 14px;
        font-weight: bold;
        cursor: pointer;
    }

    .sd-primary {
        background: #087f5b;
        color: white;
    }

    .sd-secondary {
        background: #edf3ef;
        color: #53635a;
    }

    .sd-actions button:active {
        transform: scale(.97);
    }

    @keyframes sdFade {
        from {opacity:0}
        to {opacity:1}
    }

    @keyframes sdIn {
        from {opacity:0;transform:translateY(18px) scale(.96)}
        to {opacity:1;transform:translateY(0) scale(1)}
    }

    @media(prefers-reduced-motion:reduce) {
        .sd-overlay,.sd-box {
            animation:none;
        }
    }
    `;

    document.head.appendChild(style);

    function show(message, options = {}) {
        return new Promise(resolve => {

            const overlay = document.createElement("div");
            overlay.className = "sd-overlay";

            const box = document.createElement("div");
            box.className = "sd-box";

            const logo = document.createElement("div");
            logo.className = "sd-logo";
            logo.textContent = options.icon || "🛒";

            const title = document.createElement("h3");
            title.textContent = options.title || "سِلّتي";

            const description = document.createElement("div");
            description.className = "sd-message";
            description.textContent = message;

            const actions = document.createElement("div");
            actions.className = "sd-actions";

            function close(value) {
                overlay.remove();
                resolve(value);
            }

            if (options.confirm) {

                const cancel = document.createElement("button");
                cancel.className = "sd-secondary";
                cancel.textContent = "إلغاء";
                cancel.onclick = () => close(false);

                const accept = document.createElement("button");
                accept.className = "sd-primary";
                accept.textContent = options.confirmText || "نعم، تأكيد";
                accept.onclick = () => close(true);

                actions.append(cancel, accept);

            } else {

                const ok = document.createElement("button");
                ok.className = "sd-primary";
                ok.textContent = "حسناً";
                ok.style.gridColumn = "1 / -1";
                ok.onclick = () => close(true);

                actions.appendChild(ok);
            }

            box.append(logo, title, description, actions);
            overlay.appendChild(box);
            document.body.appendChild(overlay);

        });
    }

    window.SilatiDialogs = {

        confirm(message, options = {}) {
            return show(message, {
                ...options,
                confirm: true,
                icon: options.icon || "🔐",
                title: options.title || "تأكيد العملية"
            });
        },

        alert(message, options = {}) {
            return show(message, {
                ...options,
                confirm: false,
                icon: options.icon || "🔔",
                title: options.title || "تنبيه من سِلّتي"
            });
        }

    };

    console.log("Silati Dialogs Ready ✓");

})();
