// 监听来自 background 的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "showQRResult") {
    showToast(message.text, message.type);
    sendResponse({ received: true });
  }
});

/**
 * 在页面右上角显示 Toast 提示
 */
function showToast(text, type) {
  // 移除已有的 toast
  const existing = document.getElementById("qr-reader-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "qr-reader-toast";

  const bgColor = type === "error" ? "#d32f2f" : "#1a1a2e";
  const labelColor = type === "error" ? "#ffcdd2" : "#64b5f6";
  const labelText = type === "error" ? "识别提示" : "二维码识别结果";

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
  content.style.cssText = "line-height: 1.5; user-select: text;";

  const hint = document.createElement("div");
  hint.textContent = "点击复制内容";
  hint.style.cssText =
    "margin-top: 10px; font-size: 11px; color: #888; text-align: right;";

  toast.appendChild(label);
  toast.appendChild(content);
  toast.appendChild(hint);
  document.body.appendChild(toast);

  // 入场动画
  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateX(0)";
  });

  // 点击复制
  toast.addEventListener("click", () => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        content.textContent = "已复制到剪贴板!";
        setTimeout(() => {
          toast.style.opacity = "0";
          toast.style.transform = "translateX(20px)";
          setTimeout(() => toast.remove(), 300);
        }, 1000);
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
