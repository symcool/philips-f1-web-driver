<div align="center">

# 飞利浦 F1 网页驱动

**Philips F1（Evnia SPK9418）· 一个 94 KB 的 HTML，替掉 144 MB 的官方套件**

[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](LICENSE)
[![Chrome / Edge 89+](https://img.shields.io/badge/Chrome%20%2F%20Edge-89%2B-1a73e8)](https://caniuse.com/webhid)
[![Visitors](https://api.visitorbadge.io/api/visitors?path=plumwolf.github.io%2Fphilips-f1-web-driver&label=visitors&countColor=%235d8c00)](https://plumwolf.github.io/philips-f1-web-driver/)
[![Firmware](https://img.shields.io/badge/tested%20on-V214-8a8f98)](#限制与注意)

<img src="docs/img/presets.png" width="880" alt="预设页面">

</div>

## 这是什么

官方的 Evnia Precision Center 是 144 MB 的 Electron 外壳 + .NET 本地服务 + 内核过滤驱动，装完还要常驻一个后台进程。
但这只鼠标所有能调的东西，本质就是几十条 64 字节的 HID 报文——浏览器自带的 **WebHID** 就能直接发。

所以整个驱动可以是一个 `index.html`：

- **DPI（5 档）/ LOD / 回报率 / 按键去抖 / 自动休眠 / 六个按键**，松手即写入，没有「保存」按钮
- **直线修正 / 波纹控制 / MotionSync** 三个传感器开关，写入后原样读回
- **按键支持组合键**：复制 Ctrl+C、粘贴 Ctrl+V、撤销、任务管理器等常用预设，也能自定义修饰键 + 主键
- **预设**：游戏模式（去抖 2 ms · MotionSync 关 · 1000 Hz）、办公模式（MotionSync 开 · 125 Hz），以及自定义配置快照
- **从鼠标读回当前配置**，不依赖上次写入的缓存
- **连接页**显示驱动版本与折叠更新日志，已授权设备自动直进主界面
- **设备状态条**（连接方式、大号电量、同步状态）放在主内容区顶部，4K 宽屏也醒目
- **主题默认跟随系统**，也可手动切换亮色 / 暗色
- 没有安装包、后台服务、登录和联网；配置写入鼠标板载，页面只另存一份副本

> **English** — A single-file WebHID driver for the Philips F1 (Evnia SPK9418) gaming mouse.
> Open one HTML file in Chrome or Edge and you can set DPI, LOD, polling rate, debounce, sleep timer and button
> remaps — written straight to the device over HID, no installer, no background service, no account.
> The 144 MB official suite stays uninstalled. Unofficial tool, not affiliated with Philips; tested on firmware V214 only.

## 快速开始

| 方式 | 做法 |
| --- | --- |
| **在线版** | 打开 `https://plumwolf.github.io/philips-f1-web-driver/`，零文件 |
| **离线版** | 下载 [Releases](https://github.com/PlumWolf/philips-f1-web-driver/releases/latest) 里的 `PhilipsF1-WebDriver-*.zip`，解压得到 `index.html`，双击用 Chrome / Edge 打开 |
| **源码** | `git clone https://github.com/PlumWolf/philips-f1-web-driver.git && npm start`（零依赖，可选本地服务） |

打开页面，在连接页点 **连接鼠标** → 弹窗里选带 `SPK9418` 或 `USB Receiver` 的那一项 → 改设置，松手即写入。
需要 **Chrome / Edge 89+ 桌面版**，第一次会弹设备授权。

离线版只有一个 `index.html`，不依赖 Node、Python 或服务器，双击就能用。
如果遇到每次打开都要重新选设备、无法自动连接，可在项目目录跑 `npm start`（或 `node serve.js`）改用 `http://127.0.0.1:8765` 打开：
浏览器会按来源记住授权，下次自动进入主界面。`file://` 下的 localStorage 按文件路径隔离，移动或改名后页面里的预设和副本会看不到（鼠标里的配置不受影响）。

## 界面

| 页 | 能做什么 |
| --- | --- |
| **预设** | 游戏模式、办公模式一键切换；把当前整套配置存成命名预设，一键下发（导航首位） |
| **性能** | LOD 1/2 mm；按键去抖 1–30 ms；自动休眠 1–60 分钟或关闭；回报率 125–1000 Hz；实验性传感器开关（直线修正 / 波纹控制 / MotionSync） |
| **按键** | 6 个键位重映射：鼠标键 / 键盘键约 100 个 / 常用组合键与自定义组合键 / 多媒体键 / DPI 加减 |
| **灵敏度** | 5 档 DPI（50–12000，步进 50），点数字精确输入或拖滑条 |
| **说明** | 已知限制、更新日志、配置导入导出（含预设）、恢复出厂设置 |

连接后主内容区顶部是设备状态条（连接方式 + 大号电量 + 同步状态），右上角是主题切换与断开连接。
首次打开先看到连接页，带驱动版本和折叠更新日志；授权过的设备下次会自动连接并直接进入主界面。

<div align="center">
<img src="docs/img/buttons.png" width="430" alt="按键页面">
<img src="docs/img/performance.png" width="430" alt="性能页面">
</div>

## 限制与注意

- **只在固件 V214 上验证过**（SPK9418，构建 2025-06-10）。其他固件版本的配置页可能移位，不保证能用；
  不确定时先在「说明」页读一次当前配置，读得对再改。
- **不提供固件更新**。官方套件里的「检查更新 / 升级固件」在这里没有，工具只写配置页，不碰固件区和 OTA。
- **按键去抖是双刃剑**。它是按下与松开的判定窗口：调到 2 ms 比出厂的 10 ms 大约早 8 ms 响应，跟手更明显；
  但微动老化或状况不佳时，过小的窗口会把触点抖动当成两次点击（双击），**遇到就往上调 2–4 ms**。
- **回报率只在 2.4G 下生效**（125 / 250 / 500 / 1000 Hz）。有线模式由 USB 全速端点固定 1 ms，改这个字节无效。
- **休眠是「移动即醒」**，可选 1–60 分钟，关闭写 `0xFF`；唤醒比常见方案多一点迟滞。
- **电量来自 2.4G 链路**，有线时该值可能无效（`0xFF`），状态条会显示 `--%`。
- **蓝牙模式不能在这个页面里配置**。WebHID 只枚举 USB 和 2.4G 接收器，蓝牙（BLE HID）通道既不进列表、
  也不转发厂商配置接口。要改设置就插线或插接收器，详见 FAQ。
- **直线修正 / 波纹 / MotionSync 是实验性功能**（配置页偏移 50 的功能位）。V214 实测三位都能写入并原样读回；
  直线修正容易目测（画斜线看是否被吸附），波纹和 MotionSync 在这颗 PAW3311 上的实际手感差异以使用体验为准。
- **板载只有 1 组配置**（当前设置直接写入鼠标）。「预设」页的自定义预设是存在浏览器里的软件配置档，
  相当于官方宣传「1+4」里的 4 组软件配置；宏仍未接入。
- 档位数上限 5（写 6 会被固件拒绝）；没有灯效。

## 兼容性

| 环境 | 状态 |
| --- | --- |
| Chrome / Edge 89+（Windows、macOS、Linux） | ✅ 主要目标 |
| 无痕窗口 | ✅ 可用，但每次都要重新授权 |
| Firefox / Safari、手机 / 平板 | ❌ 没有 WebHID 或桌面级 HID 授权 |
| 企业策略禁用了 WebHID | ❌ 见下方 FAQ |

| 型号 | VID | PID |
| --- | --- | --- |
| SPK9418（有线） | `0x25AA` | `0x2011` |
| SPK9418（2.4G 接收器） | `0x25AA` | `0x2012` |

同方案（PAW3311 + 富芮坤 FR800x）的其他型号大概率能用，但报文页可能不同。

## 常见问题

**弹窗里看不到鼠标？** 确认线或接收器插好；换 Chrome / Edge 再试；`chrome://device-log` 看 HID 有没有枚举。
公司电脑装了策略的话，`chrome://policy` 搜 `WebHID`。

**蓝牙模式连不上、列表里也没有？** 这是预期行为，不是故障。蓝牙走的是 BLE HID 那条通道，系统把它当另一类设备，
浏览器既不列出它，它也不带厂商配置接口（`0xFF01`）—— 没有这层接口，64 字节的配置报文无处可发。
改设置请插线或插 2.4G 接收器，改完再切回蓝牙使用。配置是写进鼠标的，不依赖这个网页；
如果你发现切换后设置回退，说明那个固件按通道分开存储，用接收器再确认一次即可。

**能不能让蓝牙也支持？** 需要走 Web Bluetooth 连 GATT，把配置报文塞进 HID 服务的 report 特征里。
这条路浏览器限制多、各系统实现不一致，目前没有做。

**改了没反应？** 看底部状态栏有没有「已写入」；有写入但行为没变，点「从鼠标读取」核对设备里的值，
再确认不是官方驱动随后覆盖了一遍。

**换台电脑设置就没了？** 配置写在鼠标板载，换电脑仍在；自定义预设和页面副本存在浏览器里，用「导出 JSON」带走，在新机器导入。

**会不会把鼠标刷坏？** 写的都是厂商配置页里的参数，不碰固件区和 OTA。但这是第三方工具，风险自担——
至少先确认型号和 PID 对得上。

**双击 `index.html` 每次都要重新选设备？** Chromium 对 `file://` 的设备授权保留不如 localhost 稳定。
在项目目录跑 `npm start`（或 `node serve.js`），改用 `http://127.0.0.1:8765` 打开，授权会被记住，下次自动连接。

## 文档

- [docs/protocol.md](docs/protocol.md) —— 报文格式、DPI 页、按键页、应答，逐字段
- [docs/hardware.md](docs/hardware.md) —— 传感器 / 主控怎么确认的，硬件天花板
- [docs/reverse-engineering.md](docs/reverse-engineering.md) —— 官方驱动架构、抓包方法、踩过的坑

命令行兜底（浏览器授权被策略挡住、或批量刷几台机器时）：

```bash
npm install                       # 只为装可选的 node-hid
node bridge/apply.js evnia.json   # 写页面导出的配置；--default 恢复默认
```

## 参与

欢迎提 issue 补充其他型号 / 固件版本的报文差异：请附型号、PID、固件版本和收发十六进制。
请不要提交厂商的二进制文件或反编译产物。

<details>
<summary>目录结构与发布到 GitHub Pages</summary>

```
index.html                 驱动本体（单文件，零外部依赖，离线版就是它）
serve.js                   可选：零依赖 Node 本地服务器（npm start），让浏览器记住授权
bridge/apply.js            不经浏览器直接写配置（需 node-hid）
bridge/measure.js          实测回报率，只读
docs/                      协议、硬件、逆向过程
```

推送到 GitHub 后，**Settings → Pages → Source 选 `GitHub Actions`**，之后的 push 会自动发布到
`https://plumwolf.github.io/philips-f1-web-driver/`。私有仓库的 Pages 需要 GitHub Pro。
Releases 里的离线包只包含一个 `index.html`。

</details>

## License

[MITNC-1.1](LICENSE)（MIT + No Capture，source-available）· 非官方工具，与飞利浦 / Evnia 无关。协议是从官方驱动与本机设备的实际 HID 报文中逆出来的。

商用、修改、分发与转售均允许；限制条款仅针对符合 [MITNC](https://github.com/the-shop/mitnc) 定义的特定 AI 实验室，详见 [LICENSE](LICENSE)。v1.2.0 及之前发布的版本仍按当时的 MIT 许可。
