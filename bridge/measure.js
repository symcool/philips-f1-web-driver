#!/usr/bin/env node
/**
 * 实测回报率：读取鼠标的输入报告，统计相邻两帧的时间间隔。
 *
 *   node bridge/measure.js          # 测 6 秒
 *   node bridge/measure.js 10       # 测 10 秒
 *
 * 用法：运行后按提示在桌面上匀速画圆（不要让鼠标停），
 * 结束时打印中位间隔与折算 Hz，用来确认网页驱动写入的档位是否真的生效。
 *
 * 只读，不发送任何报文；依赖 node-hid。
 */
const HID = require("node-hid");

const VID = 0x25aa;
const DURATION = Math.max(2, Number(process.argv[2]) || 6) * 1000;

function listMice() {
  return HID.devices().filter(
    (d) => d.vendorId === VID && d.usagePage === 0x0001 && d.usage === 0x0002
  );
}

const mice = listMice();
if (!mice.length) {
  console.error("没找到鼠标接口。请确认鼠标已连接（有线或 2.4G 接收器），且没有被独占。");
  const all = HID.devices().filter((d) => d.vendorId === VID);
  if (all.length) {
    console.error("\n同一 VID 下的其它接口：");
    for (const d of all) {
      console.error(
        `  iface=${d.interface} usagePage=0x${(d.usagePage || 0).toString(16)} usage=0x${(
          d.usage || 0
        ).toString(16)} ${d.product || ""}`
      );
    }
  }
  process.exit(1);
}

const target = mice[0];
console.log(`设备：${target.product || "未知"}  (${target.path})`);
if (process.platform === "win32") {
  console.log("提示：Windows 默认不允许 node-hid 读取鼠标顶层集合（ReadFile 0x5）。");
  console.log("如果下面收不到帧，改用 https://frameratetest.com/zh-cn/mouse-polling-rate-test/");
}
console.log(`测量 ${DURATION / 1000} 秒。开始后请在桌面上匀速画圈，保持移动。`);
console.log("3…");
setTimeout(() => {
  let dev;
  try {
    dev = new HID.HID(target.path);
  } catch (e) {
    console.error("打开失败：" + e.message + "\n如果网页驱动正开着，先关掉那个标签页再试。");
    process.exit(1);
  }

  const stamps = [];
  dev.on("data", () => stamps.push(process.hrtime.bigint()));
  dev.on("error", (e) => console.error("读取错误：" + e.message));

  setTimeout(() => {
    try { dev.close(); } catch {}
    report(stamps);
    process.exit(0);
  }, DURATION);
}, 3000);

function report(stamps) {
  if (stamps.length < 20) {
    console.log(`\n只收到 ${stamps.length} 帧，样本太少。鼠标要一直在动，再试一次。`);
    return;
  }
  const gaps = [];
  for (let i = 1; i < stamps.length; i++) {
    gaps.push(Number(stamps[i] - stamps[i - 1]) / 1e6); // ms
  }
  gaps.sort((a, b) => a - b);
  const q = (p) => gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * p))];
  const median = q(0.5);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const hz = (ms) => (ms > 0 ? Math.round(1000 / ms) : 0);

  const buckets = { "≤1.2ms": 0, "1.2–2.5": 0, "2.5–5": 0, "5–9": 0, ">9": 0 };
  for (const g of gaps) {
    if (g <= 1.2) buckets["≤1.2ms"]++;
    else if (g <= 2.5) buckets["1.2–2.5"]++;
    else if (g <= 5) buckets["2.5–5"]++;
    else if (g <= 9) buckets["5–9"]++;
    else buckets[">9"]++;
  }

  console.log(`\n样本 ${stamps.length} 帧，间隔 ${gaps.length} 个`);
  console.log(`中位 ${median.toFixed(2)} ms  → 约 ${hz(median)} Hz`);
  console.log(`均值 ${mean.toFixed(2)} ms  → 约 ${hz(mean)} Hz`);
  console.log(`P10  ${q(0.1).toFixed(2)} ms / P90 ${q(0.9).toFixed(2)} ms`);
  console.log("\n间隔分布：");
  for (const [k, v] of Object.entries(buckets)) {
    const pct = ((v / gaps.length) * 100).toFixed(0);
    console.log(`  ${k.padEnd(9)} ${String(v).padStart(5)}  ${pct}%`);
  }
  if (median > 7) {
    console.log("\n结论：像是 125 Hz（8 ms 一帧）。");
  } else if (median > 3.5) {
    console.log("\n结论：像是 250 Hz（4 ms 一帧）。");
  } else if (median > 1.8) {
    console.log("\n结论：像是 500 Hz（2 ms 一帧）。");
  } else {
    console.log("\n结论：像是 1000 Hz（1 ms 一帧）。");
  }
  console.log("提示：系统负载、接收器干扰会让数字偏大，看中位数比看均值可靠。");
}
