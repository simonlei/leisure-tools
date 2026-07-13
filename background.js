importScripts("jsQR.js", "decoders.js");

// 安装时创建右键菜单
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "decodeQR",
    title: "识别二维码",
    contexts: ["image"],
  });
  chrome.contextMenus.create({
    id: "decodeText",
    title: "解码",
    contexts: ["selection"],
  });
});

// 右键菜单点击事件
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "decodeQR") {
    await handleDecodeQR(info, tab);
  } else if (info.menuItemId === "decodeText") {
    handleDecodeText(info, tab);
  }
});

async function handleDecodeQR(info, tab) {
  const imageUrl = info.srcUrl;
  if (!imageUrl) return;

  try {
    const result = await decodeQRFromUrl(imageUrl);
    if (result) {
      if (isUrl(result)) {
        chrome.tabs.create({ url: result });
      } else {
        chrome.tabs.sendMessage(tab.id, {
          action: "showResult",
          title: "二维码识别结果",
          text: result,
          type: "text",
        });
      }
    } else {
      chrome.tabs.sendMessage(tab.id, {
        action: "showResult",
        title: "识别提示",
        text: "未识别到二维码",
        type: "error",
      });
    }
  } catch (e) {
    chrome.tabs.sendMessage(tab.id, {
      action: "showResult",
      title: "识别提示",
      text: "识别失败: " + e.message,
      type: "error",
    });
  }
}

function handleDecodeText(info, tab) {
  const text = (info.selectionText || "").trim();
  if (!text) return;

  const result = autoDecode(text);
  if (result) {
    chrome.tabs.sendMessage(tab.id, {
      action: "showResult",
      title: "解码结果 (" + result.name + ")",
      text: result.text,
      type: "text",
      autoCopy: true,
    });
  } else {
    chrome.tabs.sendMessage(tab.id, {
      action: "showResult",
      title: "解码提示",
      text: "未识别到已支持的暗号编码",
      type: "error",
    });
  }
}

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
