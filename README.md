<div align="center">

# Evnia Web Driver

**飞利浦 F1（Evnia SPK9418）的网页驱动 —— 一个 HTML 文件，替掉 144 MB 的官方套件。**

[![License](https://img.shields.io/badge/license-MIT-5d8c00)](LICENSE)
[![Chrome](https://img.shields.io/badge/Chrome%20%2F%20Edge-89%2B-1a73e8)](https://caniuse.com/webhid)
[![Install](https://img.shields.io/badge/install-none-5d8c00)](#快速开始)

<img src="docs/img/dpi.png" width="880" alt="灵敏度页面">

</div>

## 这是什么

官方的 Evnia Precision Center 是一套 144 MB 的 Electron 外壳 + .NET 本地服务 + 内核过滤驱动，
装完还要常驻一个后台进程。但这只鼠标所有可调的东西，本质上就是几十条 64 字节的 HID 报文 ——
浏览器自带的 **WebHID** 就能直接发。

所以整个驱动可以是一个 `index.html`：

- **改 DPI / 档位数 / LOD / 回报率 / 按键去抖 / 自动休眠 / 六个按键**，即时写入鼠标，不需要点保存
- **从鼠标读回当前配置**（`55 0E A5 0B` 读页），不再依赖上次写入的缓存
- **显示电量**（`55 30 A5 0B`），无线连接时右上角直接看百分比与充电状态
- **日间 / 夜间两套配色**，一键切换并记住选择
- **没有安装包、没有后台服务、没有登录、不联网**，配置只存在本机浏览器
- 拷到 U 盘、内网机器、别人的电脑上都能跑

> 非官方工具，与飞利浦 / Evnia 无关。协议是从官方驱动与本机设备的实际 HID 报文中逆出来的。

## 快速开始

三种用法，挑一种。

### 1 · 在线版（零文件，最省事）

打开 `https://<你的用户名>.github.io/evnia-web-driver/`

推送到 GitHub 后由 Actions 自动部署，HTTPS 天然满足 WebHID 的安全上下文要求。
换任何一台装了 Chrome / Edge 的电脑，打开网址就能用，不装任何东西。

### 2 · 便携包（离线 / 内网 / U 盘）

下载 Releases 里的 `EvniaWebDriver-*.zip`，解压到任意目录，**双击 `start.bat`**。

- Windows 10/11 **不需要装 Node、Python 或任何运行库**：有 Node 就用 Node，没有就用系统自带的 PowerShell 起一个本地服务器。
- 自动用 Chrome（其次 Edge）以**应用窗口**打开，没有地址栏和标签页，看起来就是个原生驱动面板。
- 端口默认 `8765`，被占用会自动往后找。

macOS / Linux 解压后执行 `./start.sh`（macOS 也可以双击 `start.command`）。

### 3 · 源码

```bash
git clone https://github.com/<你的用户名>/evnia-web-driver.git
cd evnia-web-driver
npm start            # 等同 node serve.js，零依赖
```

### 连上鼠标

1. 点右上角 **连接鼠标**
2. 在浏览器弹窗里选带 `SPK9418` 或 `USB Receiver` 的那一项
3. 改设置，松手即写入

要求：**Chrome / Edge 89+**，桌面版。第一次会弹设备授权，授权会记住。

## 为什么不能直接双击 index.html

WebHID 只在**安全上下文**里可用。`https://` 和 `http://127.0.0.1` 算安全上下文，`file://` 不算 ——
Chromium 在 `file://` 下可能不暴露 `navigator.hid`，或者不给你保存设备授权。所以启动器做的事件
就是「起一个只监听 127.0.0.1 的静态服务器 + 打开浏览器」。这也是唯一需要的"安装"。

## 界面

| 页 | 能做什么 |
| --- | --- |
| **灵敏度** | 5 档 DPI（50–12000，步进 50），选 1–5 档启用，点数字精确输入或拖滑条，点行切换当前档 |
| **性能** | LOD 1/2 mm；按键去抖 1–30 ms；自动休眠 1–60 分钟或关闭；回报率 125–1000 Hz（2.4G 生效） |
| **按键** | 6 个键位重映射：鼠标键 / 键盘键约 100 个 / 多媒体键 / DPI 加减 |
| **说明** | 已知限制、配置导入导出、恢复默认 |

右上角还有电量胶囊（点击刷新）和日间 / 夜间切换按钮。

<div align="center">
<img src="docs/img/buttons.png" width="430" alt="按键页面">
<img src="docs/img/performance.png" width="430" alt="性能页面">
</div>

## 兼容性

| 环境 | 状态 |
| --- | --- |
| Chrome / Edge 89+（Windows、macOS、Linux） | ✅ 主要目标 |
| Chrome / Edge 无痕窗口 | ✅ 可用，但每次都要重新授权 |
| Firefox / Safari | ❌ 不支持 WebHID |
| 手机 / 平板 | ❌ 没有桌面级 HID 授权 |
| 企业策略禁用 WebHID | ❌ 见 [FAQ](#faq) |

设备支持：

| 型号 | VID | PID | 说明 |
| --- | --- | --- | --- |
| SPK9418（有线） | `0x25AA` | `0x2011` | 已验证 |
| SPK9418（2.4G 接收器） | `0x25AA` | `0x2012` | 已验证 |

只在固件 **V214** 的 SPK9418 上验证过。同方案（PAW3311 + 富芮坤 FR800x 主控）的其他型号大概率能用，
但报文页可能不同，建议先用读页命令（`55 0E A5 0B`）确认地址，再动按键页。

## 发布到 GitHub

仓库已经准备好：`LICENSE`、`.gitignore`、Pages 工作流都在。

```bash
git remote add origin https://github.com/<你的用户名>/evnia-web-driver.git
git push -u origin main
```

然后 **Settings → Pages → Build and deployment → Source 选 `GitHub Actions`**。
下一次 push 会自动把 `index.html` 发布到 `https://<你的用户名>.github.io/evnia-web-driver/`。

私有仓库的 Pages 需要 GitHub Pro；公开仓库免费。

## 目录

```
.
├─ index.html                 驱动本体（单文件，零外部依赖）
├─ serve.js                   零依赖 Node 静态服务器（npm start）
├─ start.bat                  Windows 一键启动：Node → PowerShell 回退
├─ start.sh / start.command   macOS / Linux 一键启动
├─ tools/serve.ps1            免安装的 PowerShell 服务器（Win10/11 自带）
├─ bridge/apply.js            命令行兜底：不经浏览器直接写配置（需 node-hid）
├─ bridge/measure.js          实测回报率：统计输入报告间隔（只读）
├─ docs/                      协议、硬件、逆向过程
├─ .github/workflows/pages.yml
├─ LICENSE                    MIT
└─ _inspect/                  本地逆向存档，不在仓库里（.gitignore）
```

## 文档

- [docs/protocol.md](docs/protocol.md) —— 报文格式、DPI 页、按键页、应答，逐字段
- [docs/hardware.md](docs/hardware.md) —— 传感器 / 主控是怎么确认的，硬件天花板
- [docs/reverse-engineering.md](docs/reverse-engineering.md) —— 官方驱动架构、抓包方法、踩过的坑

## 命令行兜底

浏览器授权被策略挡住、或者要批量给几台机器刷同一套配置时，用导出的 JSON 直接写：

```bash
npm install                       # 只为装 node-hid（可选依赖）
node bridge/apply.js evnia.json   # 写页面导出的配置
node bridge/apply.js --default    # 恢复默认
```

走的是同一套报文，不经过浏览器。

想确认回报率到底有没有变：

- **Windows**：打开 <https://frameratetest.com/zh-cn/mouse-polling-rate-test/>，按提示晃鼠标即可。系统不允许
  `node-hid` 读鼠标顶层集合，`bridge/measure.js` 在 Windows 上会读不到帧。
- **Linux / macOS**：`node bridge/measure.js 6`，6 秒内匀速画圈，打印中位间隔与折算 Hz。

## 已知限制

- **回报率只在 2.4G 下生效**：配置页偏移 10 能写入、能回读（1=125 … 4=1000 Hz），2.4G 连接时
  主机侧实测确认 250 Hz。有线模式由 USB 全速端点固定为 1 ms，固件不按这个字节抽帧。
- **休眠是「移动即醒」**：配置页偏移 52 控制静置多久进入休眠，单位分钟，`0xFF` 关闭。
  实测休眠后晃一下就能唤醒，只是启动比常见方案多一点迟滞；固件里另有一套不可写的浅睡计时。
- **按键去抖影响每一次按下/松开**：它是按下与松开的判定窗口，不是双击间隔（双击速度是 Windows 设置）。
  调小响应更快，调大更能压住老化微动的连击；1 ms 在部分微动上可能出现双击抖动。
- **档位数上限 5**：官方 UI 的 `DPILevel` 也是 5，配置页第 6 个 `uint16` 是保留位；写 6 会被固件拒绝。
- **电量来自 2.4G 链路**：无线连接时显示百分比和充电状态；有线连接下这个值可能无效（`0xFF`），
  页面会隐藏电量胶囊。
- **无灯效**：该型号没有灯，`SupEffect=false`。
- **宏未开放**：宏走独立存储区，语义还没验证。
- **每次只能连一个配置页**：HID 是共享的，官方驱动可以同时开着，但两边同时改以最后写入为准。

## FAQ

**弹窗里看不到鼠标？**
确认线插好 / 接收器插好；换 Chrome 或 Edge 试；`chrome://device-log` 里看 HID 有没有枚举出来。
如果公司电脑装了策略，`chrome://policy` 搜 `WebHID`，被 `WebHidAllowedForUrls` 之类限制时页面拿不到设备。

**改了没反应？**
看底部状态栏有没有显示「已写入 xx ms」；有写入但行为没变，点「从鼠标读取」核对设备里的值，
再检查是不是官方驱动随后又覆盖了一遍。

**换一台电脑设置就没了？**
配置存在本机浏览器的 localStorage，不跟着鼠标走。用「导出 JSON」带走，在新机器上导入。

**双击 start.bat 被 SmartScreen 拦？**
从网上下载的 zip 会带"来自 Internet"标记。右键 zip → 属性 → 勾选**解除锁定** → 再解压；
已经解压的，对 `start.bat` 同样操作，或者点"更多信息 → 仍要运行"。

**会不会把鼠标刷坏？**
写的都是厂商配置页里的参数（DPI、LOD、按键映射），不碰固件区和 OTA。但这是第三方工具，
风险自担 —— 至少先确认你的型号和 PID 对得上。

## 参与

欢迎提 issue 补充其他型号的报文差异。提交前请附上：型号、PID、固件版本、
对应操作的收发十六进制。请不要提交厂商的二进制文件或反编译产物。

## License

[MIT](LICENSE)
