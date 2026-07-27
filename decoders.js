/**
 * 可扩展的暗号解码框架
 *
 * 每个解码器实现 { name, tryDecode(text) }：
 *   - tryDecode 返回 { text, confidence } 表示解码结果与置信度 (0-1)
 *   - 返回 null 表示不适用
 *
 * autoDecode 会依次尝试所有解码器，返回置信度最高的结果。
 */

// ---- 百家姓解码 ----
// 映射表来源：bjxah.com（与 fuliba2023.net/anhao.html 保持一致）
// 62 位姓氏 → 0-9 a-z A-Z，另外 13 个 URL 符号，另加一个兼容旧版的 卜→|
const BAIJIAXING_MAP_ENTRIES = [
  // 数字 0-9
  ["赵", "0"], ["钱", "1"], ["孙", "2"], ["李", "3"], ["周", "4"],
  ["吴", "5"], ["郑", "6"], ["王", "7"], ["冯", "8"], ["陈", "9"],
  // 小写 a-z
  ["褚", "a"], ["卫", "b"], ["蒋", "c"], ["沈", "d"], ["韩", "e"],
  ["杨", "f"], ["朱", "g"], ["秦", "h"], ["尤", "i"], ["许", "j"],
  ["何", "k"], ["吕", "l"], ["施", "m"], ["张", "n"], ["孔", "o"],
  ["曹", "p"], ["严", "q"], ["华", "r"], ["金", "s"], ["魏", "t"],
  ["陶", "u"], ["姜", "v"], ["戚", "w"], ["谢", "x"], ["邹", "y"],
  ["喻", "z"],
  // 大写 A-Z
  ["福", "A"], ["水", "B"], ["窦", "C"], ["章", "D"], ["云", "E"],
  ["苏", "F"], ["潘", "G"], ["葛", "H"], ["奚", "I"], ["范", "J"],
  ["彭", "K"], ["郎", "L"], ["鲁", "M"], ["韦", "N"], ["昌", "O"],
  ["马", "P"], ["苗", "Q"], ["凤", "R"], ["花", "S"], ["方", "T"],
  ["俞", "U"], ["任", "V"], ["袁", "W"], ["柳", "X"], ["唐", "Y"],
  ["罗", "Z"],
  // URL 特殊符号
  ["薛", "."], ["伍", "-"], ["余", "_"], ["米", "+"], ["贝", "="],
  ["姚", "/"], ["孟", "?"], ["顾", "#"], ["尹", "%"], ["江", "&"],
  ["钟", "*"], ["竺", ":"], ["赖", "|"],
  // 兼容旧版：早期用"卜"编码竖线
  ["卜", "|"],
];

const BAIJIAXING_MAP = new Map(BAIJIAXING_MAP_ENTRIES);

const MAGNET_PREFIX = "magnet:?xt=urn:btih:";
const MAGNET_RE = /^magnet:\?xt=urn:btih:[0-9a-fA-F]{40,}/i;
const ED2K_RE = /^ed2k:\/\/\|file\|.+\|\d+\|[0-9a-fA-F]{32}\|\//i;

function decodeBaijiaxingLine(line) {
  let out = "";
  let hanMatched = 0;
  let hanTotal = 0;

  for (const ch of Array.from(line)) {
    const isHan = /\p{Script=Han}/u.test(ch);
    if (isHan) {
      hanTotal++;
      const mapped = BAIJIAXING_MAP.get(ch);
      if (mapped !== undefined) {
        hanMatched++;
        out += mapped;
      } else {
        out += ch;
      }
    } else {
      // 非汉字（空白/标点/已经是ASCII的部分）原样保留
      out += ch;
    }
  }

  if (hanTotal === 0) return null;
  const confidence = hanMatched / hanTotal;
  if (confidence < 0.6) return null;

  // 后处理：若加上磁力前缀能构成合法 magnet，则自动补全
  const withMagnet = MAGNET_PREFIX + out;
  if (MAGNET_RE.test(withMagnet)) {
    return { text: withMagnet, confidence };
  }
  return { text: out, confidence };
}

const baijiaxingDecoder = {
  name: "百家姓",
  tryDecode(text) {
    // 按任意空白拆分（\n / \r / 空格 / tab / NBSP / U+2028 等），
    // 这样即使浏览器 selectionText 用非标准分隔符也能把多个暗号拆开独立解码
    const tokens = text.split(/\s+/).filter((t) => t.length > 0);
    if (tokens.length === 0) return null;

    const decoded = [];
    let confSum = 0;

    for (const token of tokens) {
      const r = decodeBaijiaxingLine(token);
      if (r) {
        decoded.push(r.text);
        confSum += r.confidence;
      }
    }

    if (decoded.length === 0) return null;
    return { text: decoded.join("\n"), confidence: confSum / decoded.length };
  },
};

// ---- 解码器注册表 ----
const DECODERS = [baijiaxingDecoder];

/**
 * 依次尝试所有解码器，返回最佳结果：
 *   { name, text, confidence } 或 null
 */
function autoDecode(text) {
  let best = null;
  for (const dec of DECODERS) {
    const r = dec.tryDecode(text);
    if (!r) continue;
    if (!best || r.confidence > best.confidence) {
      best = { name: dec.name, text: r.text, confidence: r.confidence };
    }
  }
  return best;
}

/**
 * 判断解码后的文本是否为可直接打开的 URL / 磁力 / ed2k / 迅雷链接
 */
function isOpenableLink(text) {
  if (MAGNET_RE.test(text)) return true;
  if (ED2K_RE.test(text)) return true;
  if (/^thunder:\/\//i.test(text)) return true;
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
