# 逆向过程

记录一下官方驱动是怎么工作的、报文是怎么抓到的、以及哪些路走不通。写给想移植到别的型号的人。

## 官方驱动的架构

Evnia Precision Center 不是一个纯 Electron 应用：

```
Evnia Precision Center.exe        Electron 外壳（app.asar，前端 UI）
        │  HTTP / SignalR
        ▼
http://localhost:10010/EvniaHub   本地 Hub，只监听回环
        │
EvniaServe.exe                    .NET 本地服务（常驻，开机自启）
        │  P/Invoke
GL_SDK.dll                        厂商 SDK（混淆过）
        │  DeviceIoControl
        ▼
内核过滤驱动 ──► HID 设备
```

Hub 只有一个方法：

```jsonc
// 调用
{ "functionName": "Mouse_ChangeDPILevel", "requestId": 12, "parms": { ... } }
// 结果（同名事件返回）
{ "RequestId": 12, "IsSucc": true, "err_code": 0, "Tag": "..." }
```

也就是说，**"驱动"本身只是一层翻译**：把 UI 上的滑块翻译成 `functionName` + 参数，
再由 `EvniaServe.exe` 拼成 HID 报文。真正有价值的信息全在那 64 字节里。

## 抓报文的四条路，只有一条通

| 思路 | 结果 |
| --- | --- |
| 反编译 `GL_SDK.dll` / `EvniaServe.exe` | 混淆 + 字符串加密，ILSpy 出来是一堆 `<PrivateImplementationDetails>`，收益极低 |
| 在 `hid.dll` 层钩 `HidD_SetOutputReport` | 抓不到 —— 服务不是每条报文都调它 |
| 钩 `DeviceIoControl` | 抓不到，厂商走了自己的过滤驱动 |
| **钩 `EvniaServe.exe` 的 `WriteFile` / `WriteFileEx`** | ✅ 成功，64 字节明文 |

关键点：**要钩对进程**。设备句柄是在服务启动时就打开的，钩浏览器或前端进程什么也看不到。
用 Frida attach 到 `EvniaServe.exe` 的 PID（当时是 32800），在 `WriteFile` 上 `Interceptor.attach`，
读 `lpBuffer` 的前 8 字节，命中 `55 0F AE` / `55 09 A5` 就 dump 64 字节。

```js
// 简化版
const WriteFile = Module.getExportByName("kernel32.dll", "WriteFile");
Interceptor.attach(WriteFile, {
  onEnter(args) {
    const buf = args[1], len = args[2].toInt32();
    if (len !== 64) return;
    const head = buf.readByteArray(3);
    const b = new Uint8Array(head);
    if (b[0] === 0x55 && (b[1] === 0x0f || b[1] === 0x09)) {
      console.log(hexdump(buf.readByteArray(64), { ansi: false }));
    }
  },
});
```

## 报文的其他物证

- **长度 64、无 Report ID**：用 node-hid 写必须前置 `0x00`，否则第一字节被当成 report id 吃掉，
  设备毫无反应。
- **ACK**：设备回 `0xAA` 开头的 64 字节，第 4 字节是自增事务计数。
- **无读取通道**：写页 `0x00` / `0x01` 设备不应答；`GET_REPORT` 直接被驱动层回
  `ERROR_INVALID_FUNCTION`。所以官方 UI 上的 DPI 值来自本地缓存 `ParamMouse`，
  不是从设备读的 —— 这一点用"把 DPI 写成 777 再问驱动"验证过。

## 固件包的来源

官方升级流程会把固件包解到临时目录：

```
%TEMP%\evnia-Download\SPK9418_3311_V214_20250610\
```

里面有传感器自检字符串、SDK 源文件名（`ble_hid_kbd_mice.c` 等）、以及 OTA 相关代码。
这是判断主控型号和硬件能力的主要依据（见 [hardware.md](hardware.md)）。
项目仓库里不含任何厂商二进制。

## 踩过的坑

| 坑 | 教训 |
| --- | --- |
| 以为偏移 11 是常量 `0x06` | 它其实是"启用档位数 + 1"。用 `Mouse_ChangeDPILevel` 分别设 1/3/5 档抓包才看出来 |
| `DPI+` 当成 16 位小端写 | `0xF0` 类的两个字节是**两个独立字段**，写反就变成别的功能 |
| 主控先判成 YC3121，实际是富芮坤 FR800x | 只按 SDK 文件名和镜像体积推断，没扫厂商字符串。固件里明摆着 `Freqchip` / `FR8000` / `Fr-BLE-1.0`，`strings` 一遍就能看到 |
| 在 `hid.dll` 层挂钩 | 一条都抓不到，必须钩服务的 `WriteFile` |
| 以为能读回设备状态（第一版结论） | 读页地址和写页不同：写 `0x0AAE`、读 `0x0BA5`。`YJXSDK_GetMouseInfo` 里就是先发 `0x0E` 读页再回填结构体，固件并非只写不读 |

## 换一个型号怎么搞

同一个方案（PAW3311 / 富芮坤 FR800x 主控）的鼠标大概率共用帧头，但**不要直接写**。步骤：

1. 装官方驱动，用 Frida 钩 `WriteFile`（先 `tasklist | findstr /i serve` 找进程名），
   抓一次"改 DPI"和"改一个按键"的报文；
2. 对比第 1、2 字节：如果还是 `55 0F AE` / `55 09 A5`，说明同一套协议；
3. 逐字段 diff，确认偏移是否平移（有些固件会在头部多一个字节的 profile id）；
4. 用 `bridge/apply.js` 或一段临时 node 脚本手工发一帧 DPI 页，看 `AA` 回显和鼠标实际行为；
5. 确认无误再写按键页 —— 按键写错可能导致左键失效，**手边留一个键盘**。

本项目的 `index.html` 里厂商 ID 和 PID 是常量，改这两行就能试别的型号：

```js
const VID = 0x25AA;
const PIDS = { 0x2011: "有线 USB", 0x2012: "2.4G 无线" };
```

## 未完成

- 宏（`Button_SetMacro` 的独立存储区）
- `ONE_KEY_SNIPE` 的按键编码
- 多配置档切换（`ProfileCount=1`，没有可写入口）
