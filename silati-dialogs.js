(function () {
"use strict";

if (window.SilatiDialogs) return;

const style = document.createElement("style");

style.textContent = `
.silati-dialog-overlay {
    position: fixed;
    inset: 0;
    z-index: 9999999;
    background: rgba(5, 35, 25, .58);
    backdrop-filter: blur(5px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px;
    direction: rtl;
    font-family: Tahoma, Arial, sans-serif;
    animation: silatiDialogFade .2s ease;
}

.silati-dialog-box {
    width: min(390px, 100%);
    background: #fff;
    border-radius: 22px;
    padding: 25px 20px 20px;
    text-align: center;
    box-shadow: 0 20px 65px rgba(0,0,0,.22);
    animation: silatiDialogIn .3s ease;
}

.silati-dialog-icon {
    width: 68px;
    height: 68px;
    margin: 0 auto 15px;
    border-radius: 50%;
    background: #e8f5ee;
    color: #087f5b;
    display: grid;
    place-items: center;
    font-size: 32px;
}

.silati-dialog-box h3 {
    color: #075b43;
    margin: 0 0 12px;
    font-size: 20px;
}

.silati-dialog-box p {
    color: #58675f;
    font-size: 14px;
    line-height: 1.9;
    margin: 0 0 22px;
    white-space: pre-line;
    overflow-wrap: anywhere;
}

.silati-dialog-buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
}

.silati-dialog-buttons button {
    border: 0;
    border-radius: 11px;
    padding: 13px 8px;
    font-size: 14px;
    font-weight: bold;
    cursor: pointer;
}

.silati-dialog-cancel {
    background: #edf1ee;
    color: #53635a;
}

.silati-dialog-confirm {
    background: #087f5b;
    color: white;
}

.silati-dialog-confirm:active,
.silati-dialog-cancel:active {
    transform: scale(.97);
}

@keyframes silatiDialogFade {
    from { opacity: 0; }
    to { opacity: 1; }
}

@keyframes silatiDialogIn {
    from { opacity: 0; transform: translateY(18px) scale(.96); }
    to { opacity: 1; transform: translateY(0) scale(1); }
}

@media (prefers-reduced-motion: reduce) {
    .silati-dialog-overlay,
    .silati-dialog-box {
        animation: none;
    }
}
`;

document.head.appendChild(style);

function confirm(message, options = {}) {
    return new Promise(resolve => {
        const overlay = document.createElement("div");
        overlay.className = "silati-dialog-overlay";

        const box = document.createElement("div");
        box.className = "silati-dialog-box";

        const icon = document.createElement("div");
        icon.className = "silati-dialog-icon";
        icon.textContent = options.icon || "🔔";

        const title = document.createElement("h3");
        title.textContent = options.title || "تأكيد العملية";

        const text = document.createElement("p");
        text.textContent = message || "هل تريد متابعة العملية؟";

        const buttons = document.createElement("div");
        buttons.className = "silati-dialog-buttons";

        const cancel = document.createElement("button");
        cancel.className = "silati-dialog-cancel";
        cancel.textContent = options.cancelText || "تراجع";

        const accept = document.createElement("button");
        accept.className = "silati-dialog-confirm";
        accept.textContent = options.confirmText || "تأكيد";

        buttons.append(cancel, accept);
        box.append(icon, title, text, buttons);
        overlay.appendChild(box);
        document.body.appendChild(overlay);

        function close(result) {
            overlay.remove();
            resolve(result);
        }

        cancel.addEventListener("click", () => close(false));
        accept.addEventListener("click", () => close(true));

        overlay.addEventListener("click", event => {
            if (event.target === overlay) close(false);
        });
    });
}

window.SilatiDialogs = { confirm };

console.log("Silati Dialogs Ready ✓");

})();
