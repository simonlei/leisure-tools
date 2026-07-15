// 监听来自 background 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "showResult" || message.action === "showQRResult") {
    showToast(message.text, message.type, message.title, message.autoCopy);
    sendResponse({ received: true });
  }
});

/**
 * 在页面右上角显示 Toast 提示
 * @param {boolean} autoCopy 是否立即将 text 写入剪贴板
 */
function showToast(text, type, title, autoCopy) {
  const existing = document.getElementById("qr-reader-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "qr-reader-toast";

  const bgColor = type === "error" ? "#d32f2f" : "#1a1a2e";
  const labelColor = type === "error" ? "#ffcdd2" : "#64b5f6";
  const labelText = title || (type === "error" ? "提示" : "结果");

  toast.style.cssText = [
    "position: fixed",
    "top: 20px",
    "right: 20px",
    "background: " + bgColor,
    "color: #fff",
    "padding: 16px 24px",
    "border-radius: 10px",
    "box-shadow: 0 4px 20px rgba(0,0,0,0.35)",
    "z-index: 2147483647",
    "font-size: 14px",
    "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    "max-width: 420px",
    "word-break: break-all",
    "cursor: pointer",
    "transition: opacity 0.3s ease, transform 0.3s ease",
    "opacity: 0",
    "transform: translateX(20px)",
  ].join("; ");

  const label = document.createElement("div");
  label.textContent = labelText;
  label.style.cssText =
    "font-weight: 700; margin-bottom: 8px; color: " + labelColor + "; font-size: 13px;";

  const content = document.createElement("div");
  content.textContent = text;
  content.style.cssText =
    "line-height: 1.5; user-select: text; white-space: pre-wrap;";

  const hint = document.createElement("div");
  hint.style.cssText =
    "margin-top: 10px; font-size: 11px; color: #888; text-align: right;";
  hint.textContent = autoCopy ? "正在复制…" : "点击复制内容";

  toast.appendChild(label);
  toast.appendChild(content);
  toast.appendChild(hint);
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateX(0)";
  });

  // 自动复制到剪贴板
  if (autoCopy && type !== "error") {
    copyToClipboard(text)
      .then(() => {
        hint.textContent = "✓ 已复制到剪贴板";
        hint.style.color = "#81c784";
      })
      .catch(() => {
        hint.textContent = "复制失败，点击手动复制";
        hint.style.color = "#ffb74d";
      });
  }

  // 点击复制（手动重试或非 autoCopy 场景）
  toast.addEventListener("click", () => {
    copyToClipboard(text)
      .then(() => {
        hint.textContent = "✓ 已复制到剪贴板";
        hint.style.color = "#81c784";
      })
      .catch(() => {});
  });

  // 5秒后自动消失
  setTimeout(() => {
    if (toast.parentNode) {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(20px)";
      setTimeout(() => toast.remove(), 300);
    }
  }, 5000);
}

/**
 * 写剪贴板：优先用异步 clipboard API，失败则回退到 execCommand
 */
function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return fallbackCopy(text);
}

function fallbackCopy(text) {
  return new Promise((resolve, reject) => {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText =
        "position:fixed;top:-1000px;left:-1000px;opacity:0;pointer-events:none;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      ok ? resolve() : reject(new Error("execCommand failed"));
    } catch (e) {
      reject(e);
    }
  });
}
