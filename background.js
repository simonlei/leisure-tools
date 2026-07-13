importScripts("jsQR.js");

// 安装时创建右键菜单
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "decodeQR",
    title: "识别二维码",
    contexts: ["image"],
  });
});

// 右键菜单点击事件
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "decodeQR") return;

  const imageUrl = info.srcUrl;
  if (!imageUrl) return;

  try {
    const result = await decodeQRFromUrl(imageUrl);
    if (result) {
      // 判断是否为 URL
      if (isUrl(result)) {
        chrome.tabs.create({ url: result });
      } else {
        // 非URL结果，发送到页面显示
        chrome.tabs.sendMessage(tab.id, {
          action: "showQRResult",
          text: result,
          type: "text",
        });
      }
    } else {
      chrome.tabs.sendMessage(tab.id, {
        action: "showQRResult",
        text: "未识别到二维码",
        type: "error",
      });
    }
  } catch (e) {
    chrome.tabs.sendMessage(tab.id, {
      action: "showQRResult",
      text: "识别失败: " + e.message,
      type: "error",
    });
  }
});

/**
 * 从图片URL解码二维码
 */
async function decodeQRFromUrl(url) {
  const response = await fetch(url);
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);

  // 限制最大尺寸，避免超大图片导致性能问题
  const MAX_SIZE = 1500;
  let width = bitmap.width;
  let height = bitmap.height;

  if (width > MAX_SIZE || height > MAX_SIZE) {
    const scale = MAX_SIZE / Math.max(width, height);
    width = Math.floor(width * scale);
    height = Math.floor(height * scale);
  }

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);

  const code = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: "attemptBoth",
  });

  return code ? code.data : null;
}

/**
 * 判断字符串是否为有效的URL
 */
function isUrl(text) {
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
