# 硬件

一只 2025 年的入门级游戏鼠标，方案很典型：**原相传感器 + 国产三模主控**，厂商把能砍的都砍了。

| 项目 | 值 | 依据 |
| --- | --- | --- |
| 型号 | Philips Evnia SPK9418（Evnia 4000 系列） | USB 产品字符串 |
| 传感器 | **PixArt PAW3311** | 官方规格书 + 固件自检字符串 + 固件包名 |
| 主控 | **富芮坤 FreqChip FR800x（FR8000 系列，Cortex-M3）** | 固件字符串 `Freqchip` / `FR8000` / `Fr-BLE-1.0`；具体后缀未拆机 |
| 固件 | V214（构建 2025-06-10） | `Device_GetDeviceInfo` |
| VID / PID（有线） | `0x25AA` / `0x2011` | 设备描述符 |
| VID / PID（2.4G） | `0x25AA` / `0x2012` | 设备描述符 |
| 厂商字符串 | `YJX-CHIP`（永佳新） | 设备描述符 |
| 配置接口 | MI_02，`usagePage 0xFF01` / `usage 0x10` | 报告描述符 |
| 报文 | 64 字节，无 Report ID | 端点描述符 |
| DPI | 50–12000 | 官方规格 + 实测 |
| 板载配置 | 1 组 | `ProfileCount=1` |

官方宣传的 "1+4" 是 1 组板载 + 4 组软件配置，不是 5 组板载。

## 传感器：PAW3311

三条独立证据：

1. **官方规格书**（documents.philips.com 的 SPK9418 数据页）写明光电传感器 **PAW3311**，
   12 000 DPI / 300 IPS / 35 G。
2. **固件自检代码**里有这样一段字符串：

   ```
   *PAW3311 ID(0x50):0x%02X inv(0xAF)=0x%02X,pwr=%d
   ```

   上电时读传感器 ID 寄存器 `0x50`，并校验反码 `0xAF`，不合格就报错。这是最硬的证据。
3. **固件包名** `SPK9418_3311_V214_20250610`，`3311` 就是传感器型号。

顺带一个反证：某比价网站把这只鼠标标成"3950 引擎 / 8000 Hz"，与官方规格书和固件都不符，
是用户众包的错标。

## 主控：富芮坤 FreqChip FR800x

固件里直接写了厂商和系列，不用猜。`strings` 一遍就能看到：

| 偏移 | 字符串 | 含义 |
| --- | --- | --- |
| `0x052E8` | `FR8000` | 芯片系列 |
| `0x09C6C` | `Freqchip` | 厂商（富芮坤微电子） |
| `0x09C78` | `Fr-BLE-1.0` | 富芮坤蓝牙协议栈名 |
| `0x09C84` | `2025-06-06` | 协议栈构建日期 |
| `0x09B78` | `Jun  6 2025` / `10:44:14` | 编译时间戳（`__DATE__` / `__TIME__`） |
| `0x09B60` | `YJX.co.!` | 方案商标识（永佳新） |

这三条 `Freqchip` / `FR8000` / `Fr-BLE-1.0` 是厂商自报家门，比任何架构推断都硬。
周围还有一批 SDK 惯用字符串，风格完全对得上：

```
Flash CAPACITY=%X,ID:%X,ota_enable=%d
USER_EVT_USB_IN / USER_EVT_USB_OUT
usb_mode_deinit / <<<usb_mode_wakeup_init
OTA_CHECK_FAIL / OTA_ADDR_ERROR
2.4G DONGLE disconnect / Start peer 2.4G M=%d,R=%d
..\code\ble_kbd_mice_dongle.c
..\code\dongle_mode_profile\simple_gatt_service.c
```

### FR800x 官方规格

| 项目 | 值 |
| --- | --- |
| 内核 | ARM Cortex-M3，最高 96 MHz |
| Flash | 512 KB（FR8003A / FR8008A）～ 16 MB（FR8008HP 叠封） |
| SRAM | 56 KB + 4 KB Cache（部分型号资料写 64 KB） |
| ROM | 128 KB（BOOT + 协议栈）/ 150 KB |
| 无线 | BLE 5.1 / 5.3，2M/1M/500K/125K；私有 2.4G 模式 |
| USB | USB 2.0 OTG Full-Speed |
| 官方应用 | 智能键鼠、USB Dongle、穿戴、Mesh |

这解释了这只鼠标为什么能同时做「有线 USB + 2.4G 接收器 + BLE」三模 —— FR800x 本来就是给键鼠和
dongle 设计的平台。具体后缀（FR8003A / FR8008A / FR8008G / GP / HP）固件里没有写死，只能拆机看
丝印；QFN40 5×5 与 QFN48 6×6 都是常见封装。

### 之前为什么误判成易兆微 YC3121

第一版结论写的是 YC3121，理由有两条，现在看都站不住：

- 固件里残留的 `..\code\ble_hid_kbd_mice.c`、`..\code\ble_kbd_mice_dongle.c`、
  `..\ip\ble\hl_api\gatt\gatt_api.c` 看起来像易兆微的三模键鼠 SDK。但这些是**应用层/demo 文件名**，
  `gatt_api.c` 这类是 BLE 协议栈的通用命名，很多家的 SDK 都这么叫，不足以指向任何一家芯片厂。
- "152 KB 镜像只有 512 KB Flash 才装得下"是**循环论证**：先假定是 YC3121，再拿"YC3121 有 512 KB"
  去证明它能装下。真正的反证只是"YC13XX 装不下"，那从来不是"是 YC3121"的证据。

而真正的证据一直在固件里，用 `strings` 一条命令就能看到。第一轮检索只搜了功能关键词
（`angle` / `snap` / `ripple` / `debounce` …），没搜厂商名，是方法上的疏漏。

**教训：先扫厂商与型号字符串，再做架构、容量这类间接推断。**

> 这条修正是把固件交给另一个模型独立分析后发现的，结论一致：富芮坤 FR8000 系列。

## 硬件天花板

结论先说：官方界面藏了几项，配置页里确实有对应字节；但传感器与 USB 的物理上限改不了。

| 项目 | 结论 | 依据 |
| --- | --- | --- |
| 回报率 | **上限 1000 Hz，有线降不下来** | USB 端点描述符 `07 05 81 03 40 00 01`：全速、64 字节、`bInterval=1`；配置页偏移 10 能写入并回读，但固件不按它抽帧 |
| 125 / 250 / 500 Hz | 能存住，有线不生效 | 厂商插件 `YJXSDK_SetReportRate` + 偏移 10；实测写 125 后回读为 1，主机侧仍 ~1000 Hz。预计只作用于 2.4G 链路 |
| 性能设定（IPS / G / 加速） | 传感器固定 | PAW3311 硬件规格，固件没有开放对应寄存器 |
| 按键去抖 | **可调 1–30 ms** | 配置页偏移 51；插件 `YJXSDK_SetKeyDebounceTime`。影响每次按下/松开的判定窗口，不是双击间隔 |
| 直线修正（Angle Snap） | 有配置位，未验证效果 | 偏移 50 的 bit0；插件 `YJXSDK_SetAngleSnapping`。固件字符串检索零命中，可能被编译裁剪或传感器不支持 |
| 波纹控制（Ripple Control） | 有配置位，未验证效果 | 偏移 50 的 bit4；插件 `YJXSDK_SetRippleControl` |
| MotionSync | 有配置位，未验证效果 | 偏移 50 的 bit5；插件 `YJXSDK_SetMotionSync` |
| 电源管理 | 深睡可调，浅睡固定 | 配置页偏移 52（分钟，`0xFF` 关闭）；固件有 `1.SLEEP TIME` / `2.SLEEP TIME` 两级计时，浅睡（晃动唤醒）由固件管理 |
| 灯效 | 无 | `SupEffect=false`；固件里虽有 `user_data.rgb_led_mode`，该型号没有灯 |
| 狙击键 | 固件里有，没开放 | 字符串 `ONE_KEY_SNIPE`、`L_KEY_MACRO`、`SWITCH PROFILE` 存在，按键功能菜单里没有 |
| 板载配置 | 1 组 | `ProfileCount=1` |

一句话：PAW3311 + FR800x 的单模方案，物理上限是 1000 Hz、无灯、单板载配置；软件层还藏着
去抖、深睡和几个传感器开关。

> 固件字符串检索是**强证据**，不是数学证明 —— 编译器会内联、会裁剪字符串，也可能有未走到的
> 代码路径。要绝对确认只能拆机 + 读 Flash。

继续挖的空间不在"性能参数"，而在**按键映射的表达力**：固件支持键盘 / 多媒体 / DPI 加减，
官方 UI 只开放了其中一部分，这部分已经在本项目里解出来了（见 [protocol.md](protocol.md)）。

## 拆机参考

没拆。要拆的话注意两点：脚贴下面通常有螺丝；PAW3311 是光学传感器，别用酒精直接擦透镜。
拆到主控后对照富芮坤的丝印（FR800x 常见 QFN40 5×5 与 QFN48 6×6），把系列确认到具体后缀，
就可以把文档里"系列确认、后缀未定"的说法去掉。
