/* =========================================
   سِلّتي | نظام مؤثرات النجاح الاحترافي
   الإصدار 1.0
========================================= */

(function () {
    "use strict";

    if (window.SilatiEffects) return;

    const SETTINGS = {
        duration: 3200,
        vibration: true,
        sound: false,
        position: "top",
        brand: "سِلّتي"
    };

    const style = document.createElement("style");

    style.textContent = `
    .silati-toast-container {
        position: fixed;
        top: 18px;
        right: 0;
        left: 0;
        z-index: 999999;
        display: flex;
        justify-content: center;
        padding: 0 14px;
        pointer-events: none;
        font-family: Tahoma, Arial, sans-serif;
    }

    .silati-toast {
        width: min(420px, 100%);
        background: #ffffff;
        border: 1px solid #dceee4;
        border-radius: 18px;
        padding: 14px 16px;
        display: flex;
        align-items: center;
        gap: 13px;
        box-shadow: 0 12px 40px rgba(7,91,67,.17);
        pointer-events: auto;
        animation: silatiToastIn .4s cubic-bezier(.2,.8,.2,1);
        direction: rtl;
        overflow: hidden;
        position: relative;
    }

    .silati-toast::after {
        content: "";
        position: absolute;
        right: 0;
        top: 0;
        bottom: 0;
        width: 4px;
        background: #087f5b;
    }

    .silati-success-icon {
        width: 43px;
        height: 43px;
        min-width: 43px;
        border-radius: 50%;
        background: #e5f7ec;
        color: #087f5b;
        display: grid;
        place-items: center;
        font-size: 25px;
        font-weight: bold;
        animation: silatiCheck .5s ease .1s both;
    }

    .silati-toast-content {
        flex: 1;
        min-width: 0;
    }

    .silati-toast-title {
        color: #075b43;
        font-size: 14px;
        font-weight: bold;
        margin-bottom: 3px;
    }

    .silati-toast-message {
        color: #53675e;
        font-size: 13px;
        line-height: 1.6;
        overflow-wrap: anywhere;
    }

    .silati-toast-close {
        border: 0;
        background: transparent;
        color: #8a9b92;
        font-size: 20px;
        cursor: pointer;
        padding: 3px 6px;
    }

    .silati-toast-progress {
        position: absolute;
        bottom: 0;
        right: 0;
        height: 3px;
        background: #087f5b;
        animation: silatiProgress linear forwards;
    }

    .silati-toast.hide {
        animation: silatiToastOut .3s ease forwards;
    }

    .silati-celebration {
        position: fixed;
        inset: 0;
        z-index: 1000000;
        display: grid;
        place-items: center;
        padding: 20px;
        background: rgba(9, 35, 27, .48);
        backdrop-filter: blur(5px);
        animation: silatiFade .25s ease;
        font-family: Tahoma, Arial, sans-serif;
        direction: rtl;
    }

    .silati-celebration-card {
        width: min(390px, 100%);
        background: white;
        border-radius: 25px;
        padding: 30px 22px;
        text-align: center;
        box-shadow: 0 20px 65px rgba(0,0,0,.2);
        animation: silatiCardIn .45s cubic-bezier(.2,.8,.2,1);
    }

    .silati-celebration-mark {
        width: 85px;
        height: 85px;
        border-radius: 50%;
        margin: 0 auto 18px;
        display: grid;
        place-items: center;
        background: #e5f7ec;
        color: #087f5b;
        font-size: 48px;
        animation: silatiCheck .6s ease;
    }

    .silati-celebration-card h2 {
        color: #075b43;
        font-size: 21px;
        margin: 0 0 10px;
    }

    .silati-celebration-card p {
        color: #64766f;
        font-size: 14px;
        line-height: 1.8;
        margin: 0 0 22px;
    }

    .silati-celebration-button {
        width: 100%;
        border: 0;
        border-radius: 13px;
        padding: 13px;
        background: #087f5b;
        color: white;
        font-size: 15px;
        font-weight: bold;
        cursor: pointer;
    }

    .silati-particle {
        position: fixed;
        z-index: 1000001;
        top: -15px;
        width: 9px;
        height: 13px;
        border-radius: 3px;
        pointer-events: none;
        animation: silatiFall 2.2s ease-in forwards;
    }

    @keyframes silatiToastIn {
        from { opacity: 0; transform: translateY(-22px) scale(.96); }
        to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes silatiToastOut {
        to { opacity: 0; transform: translateY(-15px) scale(.97); }
    }

    @keyframes silatiCheck {
        0% { transform: scale(.4); opacity: 0; }
        70% { transform: scale(1.15); }
        100% { transform: scale(1); opacity: 1; }
    }

    @keyframes silatiProgress {
        from { width: 100%; }
        to { width: 0%; }
    }

    @keyframes silatiFade {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    @keyframes silatiCardIn {
        from { opacity: 0; transform: translateY(25px) scale(.92); }
        to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes silatiFall {
        to {
            transform: translateY(105vh) rotate(650deg);
            opacity: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .silati-toast,
        .silati-celebration,
        .silati-celebration-card,
        .silati-success-icon,
        .silati-particle {
            animation-duration: .01ms !important;
        }
    }
    `;

    document.head.appendChild(style);

    let toastContainer = null;

    function getContainer() {
        if (toastContainer && document.body.contains(toastContainer)) {
            return toastContainer;
        }

        toastContainer = document.createElement("div");
        toastContainer.className = "silati-toast-container";
        toastContainer.setAttribute("aria-live", "polite");
        toastContainer.setAttribute("aria-atomic", "true");

        document.body.appendChild(toastContainer);

        return toastContainer;
    }

    function vibrate(pattern) {
        if (!SETTINGS.vibration) return;

        try {
            if ("vibrate" in navigator) {
                navigator.vibrate(pattern || 35);
            }
        } catch (e) {}
    }

    function playSound() {
        if (!SETTINGS.sound) return;

        try {
            const AudioContext =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioContext) return;

            const context = new AudioContext();
            const oscillator = context.createOscillator();
            const gain = context.createGain();

            oscillator.type = "sine";
            oscillator.frequency.setValueAtTime(660, context.currentTime);
            oscillator.frequency.setValueAtTime(880, context.currentTime + .12);

            gain.gain.setValueAtTime(.0001, context.currentTime);
            gain.gain.exponentialRampToValueAtTime(.12, context.currentTime + .03);
            gain.gain.exponentialRampToValueAtTime(.0001, context.currentTime + .3);

            oscillator.connect(gain);
            gain.connect(context.destination);

            oscillator.start();
            oscillator.stop(context.currentTime + .3);

            oscillator.onended = () => context.close();
        } catch (e) {}
    }

    function success(message, options = {}) {
        if (!document.body) return;

        const duration = Number(options.duration) || SETTINGS.duration;
        const title = options.title || "تمت العملية بنجاح";

        const container = getContainer();

        const toast = document.createElement("div");
        toast.className = "silati-toast";

        const icon = document.createElement("div");
        icon.className = "silati-success-icon";
        icon.textContent = "✓";

        const content = document.createElement("div");
        content.className = "silati-toast-content";

        const heading = document.createElement("div");
        heading.className = "silati-toast-title";
        heading.textContent = title;

        const description = document.createElement("div");
        description.className = "silati-toast-message";
        description.textContent = message || "تم تنفيذ طلبك بنجاح.";

        const close = document.createElement("button");
        close.className = "silati-toast-close";
        close.type = "button";
        close.textContent = "×";
        close.setAttribute("aria-label", "إغلاق");

        const progress = document.createElement("div");
        progress.className = "silati-toast-progress";
        progress.style.animationDuration = duration + "ms";

        content.appendChild(heading);
        content.appendChild(description);

        toast.appendChild(icon);
        toast.appendChild(content);
        toast.appendChild(close);
        toast.appendChild(progress);

        container.appendChild(toast);

        vibrate();
        playSound();

        let timer;

        function removeToast() {
            clearTimeout(timer);

            if (!toast.isConnected) return;

            toast.classList.add("hide");

            setTimeout(() => {
                toast.remove();

                if (container && !container.children.length) {
                    container.remove();
                    toastContainer = null;
                }
            }, 300);
        }

        close.addEventListener("click", removeToast);

        timer = setTimeout(removeToast, duration);

        return {
            close: removeToast
        };
    }

    function particles() {
        const symbols = ["#087f5b", "#e5b84b", "#56b68b", "#b8e7cb", "#ffffff"];

        for (let i = 0; i < 32; i++) {
            const particle = document.createElement("span");

            particle.className = "silati-particle";
            particle.style.left = Math.random() * 100 + "vw";
            particle.style.background =
                symbols[Math.floor(Math.random() * symbols.length)];
            particle.style.animationDelay = Math.random() * .65 + "s";
            particle.style.animationDuration = (1.6 + Math.random()) + "s";

            document.body.appendChild(particle);

            setTimeout(() => particle.remove(), 3000);
        }
    }

    function celebrate(message, options = {}) {
        if (!document.body) return;

        const overlay = document.createElement("div");
        overlay.className = "silati-celebration";

        const card = document.createElement("div");
        card.className = "silati-celebration-card";

        const mark = document.createElement("div");
        mark.className = "silati-celebration-mark";
        mark.textContent = "✓";

        const title = document.createElement("h2");
        title.textContent = options.title || "أحسنت! تمت بنجاح";

        const description = document.createElement("p");
        description.textContent =
            message || "اكتملت العملية بنجاح. شكراً لاستخدامك سِلّتي.";

        const button = document.createElement("button");
        button.className = "silati-celebration-button";
        button.type = "button";
        button.textContent = options.buttonText || "متابعة";

        card.appendChild(mark);
        card.appendChild(title);
        card.appendChild(description);
        card.appendChild(button);

        overlay.appendChild(card);
        document.body.appendChild(overlay);

        particles();
        vibrate([45, 35, 70]);
        playSound();

        function close() {
            overlay.remove();

            if (typeof options.onClose === "function") {
                options.onClose();
            }
        }

        button.addEventListener("click", close);

        if (options.closeOnBackdrop !== false) {
            overlay.addEventListener("click", function (event) {
                if (event.target === overlay) close();
            });
        }

        return { close };
    }

    function configure(options = {}) {
        Object.assign(SETTINGS, options);
    }

    window.SilatiEffects = {
        success,
        celebrate,
        configure
    };

    console.log("Silati Effects Ready ✓");

})();
