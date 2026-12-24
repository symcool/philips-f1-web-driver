#!/usr/bin/env node
/**
 * 命令行兜底：把导出的配置 JSON 直接写进鼠标（不经过浏览器）。
 *
 *   node bridge/apply.js evnia-spk9418.json
 *   node bridge/apply.js --default
 *
 * 依赖：node-hid（本目录已安装）
 */
const fs = require("fs");
const path = require("path");
const HID = require("node-hid");

const VID = 0x25aa;

const FUNCS = {
  left:       [0x20, 0x0001],
  right:      [0x20, 0x0002],
  middle:     [0x20, 0x0004],
  back:       [0x20, 0x0008],
  forward:    [0x20, 0x0010],
  dblclick:   [0x22, 0x0001],
  scrollUp:   [0x21, 0x0138],
  scrollDown: [0x21, 0xff38],
  scrollLeft: [0x21, 0xfff8],
  scrollRight:[0x21, 0x01f8],
  dpiUp:      [0xF0, 0x0101],
  dpiDown:    [0xF0, 0x0201],
  dpiCycle:   [0x21, 0x0055],
  none:       [0x00, 0x0000],
};

// 槽位值 → 报文记录。k: 开头是 HID 键码，mm: 开头是 HID Consumer 码
function slotRecord(id) {
  const s = String(id || "none");
  if (s.startsWith("k:")) {
    const [usage, mod] = s.slice(2).split(".").map(Number);
    return [0x10, mod || 0, usage || 0];
  }
  if (s.startsWith("mm:")) {
    const code = Number(s.slice(3)) || 0;
    return [0x30, code & 0xff, (code >> 8) & 0xff];
  }
  const [cat, code] = FUNCS[s] || FUNCS.none;
  return [cat, code & 0xff, (code >> 8) & 0xff];
}

const DEFAULTS = {
  dpi: [400, 800, 1600, 3200, 6400],
  levels: 5,
  active: 2,
  lod: 1,
  rate: 3,       // 0=125 1=250 2=500 3=1000 Hz
  debounce: 10,  // 1–30 ms
  sleep: 255,    // 自动休眠分钟数，255 = 不自动
  angleSnap: true,
  ripple: false,
  motionSync: false,
  flagsRaw: 0x01,
  slots: [null, "left", "right", "middle", "back", "forward", "dpiCycle", "scrollUp", "scrollDown"],
};

function dpiPacket(s) {
  const p = Buffer.alloc(64);
  Buffer.from([0x55, 0x0f, 0xae, 0x0a, 0x2e, 0x01, 0x01, 0x00, 0x00, 0x00, 0x04]).copy(p, 0);
  p[10] = ((Number.isInteger(s.rate) ? s.rate : 3) + 1) & 0xff;  // 回报率档位 + 1
  p[11] = ((Number(s.levels) || 5) + 1) & 0xff;
  p[12] = (s.active + 1) & 0xff;
  const arr = Array.isArray(s.dpi) && s.dpi.length ? s.dpi : DEFAULTS.dpi;
  for (let i = 0; i < 6; i++) {
    // 设备只有 5 档，第 6 个 uint16 保留，镜像最后一个有效值
    const v = i < arr.length ? arr[i] : arr[arr.length - 1];
    p.writeUInt16LE(v & 0xffff, 13 + i * 2);
  }
  p[49] = s.lod;
  // 功能位：bit0 直线修正 / bit4 波纹控制 / bit5 MotionSync，保留未知位
  const known = 0x01 | 0x10 | 0x20;
  let flags = (Number.isInteger(s.flagsRaw) ? s.flagsRaw : 0x01) & ~known;
  if (s.angleSnap) flags |= 0x01;
  if (s.ripple) flags |= 0x10;
  if (s.motionSync) flags |= 0x20;
  p[50] = flags & 0xff;
  p[51] = Math.min(30, Math.max(1, Number(s.debounce) || 10));
  p[52] = (Number.isInteger(s.sleep) ? s.sleep : 255) & 0xff;
  p[53] = 0xff;
  return p;
}

function buttonPacket(s) {
  const p = Buffer.alloc(64);
  Buffer.from([0x55, 0x09, 0xa5, 0x22, 0x20]).copy(p, 0);
  for (let n = 0; n <= 8; n++) {
    const rec = n === 0 ? [0x20, 0x00, 0x00] : slotRecord(s.slots[n]);
    p[4 + n * 4] = rec[0];
    p[5 + n * 4] = rec[1];
    p[6 + n * 4] = rec[2];
    p[7 + n * 4] = 0x00;
  }
  return p;
}

function pickDevice() {
  const devs = HID.devices().filter(
    (d) => d.vendorId === VID && (d.usagePage === 0xff01 || d.usagePage === 0xffa5)
  );
  const vendor = devs.filter((d) => d.usagePage === 0xff01);
  const mouse = vendor.find((d) => (d.product || "").includes("SPK9418"));
  return mouse || vendor[0] || devs[0] || null;
}

function exchange(dev, packet) {
  return new Promise((resolve) => {
    const buf = Buffer.concat([Buffer.from([0x00]), packet]);
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; cleanup(); resolve(null); }
    }, 900);
    const onData = (d) => {
      if (done) return;
      done = true; cleanup();
      resolve(Buffer.from(d));
    };
    function cleanup() { clearTimeout(timer); dev.removeListener("data", onData); }
    dev.on("data", onData);
    dev.write(buf);
  });
}

(async () => {
  const arg = process.argv[2];
  let state = DEFAULTS;
  if (arg && arg !== "--default") {
    const file = path.resolve(arg);
    if (!fs.existsSync(file)) { console.error("找不到文件：" + file); process.exit(1); }
    state = Object.assign({}, DEFAULTS, JSON.parse(fs.readFileSync(file, "utf8")));
  }

  const target = pickDevice();
  if (!target) {
    console.error("没找到设备。确认鼠标已插好，或换一个 USB 口。");
    process.exit(1);
  }
  console.log(`设备: ${target.product}  (0x${target.productId.toString(16)})`);

  const dev = new HID.HID(target.path);
  const a1 = await exchange(dev, dpiPacket(state));
  console.log("DPI 报文:", a1 ? "ACK " + a1.toString("hex").slice(0, 24) + "…" : "无应答（可能仍已生效）");

  await new Promise((r) => setTimeout(r, 200));
  const a2 = await exchange(dev, buttonPacket(state));
  console.log("按键报文:", a2 ? "ACK " + a2.toString("hex").slice(0, 24) + "…" : "无应答（可能仍已生效）");

  dev.close();
  console.log("完成。DPI:", state.dpi.join(" / "), "| 启用", state.levels, "档 | 当前第", state.active + 1, "档 | LOD", state.lod, "mm");
  console.log("去抖:", state.debounce, "ms | 休眠:", state.sleep === 255 ? "不自动" : state.sleep + " 分钟", "| 回报率档位:", state.rate);
  console.log("功能位: 0x" + dpiPacket(state)[50].toString(16).padStart(2, "0").toUpperCase(),
    "| 直线修正:", state.angleSnap ? "开" : "关", "| 波纹:", state.ripple ? "开" : "关", "| MotionSync:", state.motionSync ? "开" : "关");
})().catch((e) => { console.error("失败:", e.message); process.exit(1); });
