---
name: dabing-xiaowu-live-recorder-xiaojiu
display_name: 大冰的小屋直播录音台小九
display_name_en: Dabing Cabin Live Recorder Xiaojiu
description_zh: 在 Mac 上同时监测抖音和快手直播间，经授权录制画面与声音，按场次保存录像、弹幕字幕和直播数据。需 Chrome 和 Node.js 22 或更新版本。
description_en: Monitor Douyin and Kuaishou streams on Mac. Record shared tabs with audio and save chat subtitles and metrics locally. Requires Chrome and Node.js 22 or later.
version: 1.0.0
author: 酒昭洋
examples_zh:
  - 打开大冰的小屋直播录音台小九，我想试录两个演示直播间。
  - 帮我设置抖音直播间开播自动录。
  - 找到最近一场录像和对应的弹幕字幕。
examples_en:
  - Open the recorder and try both demo rooms.
  - Set up automatic recording for a Douyin live stream.
  - Find my last recording and its chat subtitles.
description: 大冰的小屋直播录音台小九。在 Mac 上打开本地工作台，监测抖音或快手的多个直播间，按用户选择立即录制或开播自动录，保存录像、弹幕字幕与直播数据。适合直播值守、试录和查找历史场次。
---

# 大冰的小屋直播录音台小九

使用随包程序运行工作台。仅录制用户有权保存的内容。只问用法时直接说明。名称不代表内置主播地址，使用用户指定的直播间。

## 打开工作台

1. 在本机 macOS 桌面运行，需 Google Chrome 和 Node.js 22 或更新版本。以本文件所在目录为工作目录，执行 `node start.cjs --check`。找不到 node 时检查 /usr/local/bin/node 和 /opt/homebrew/bin/node。缺少依赖则说明原因，不自动安装。
2. 已运行时切回已有窗口。检查通过后用可持续运行的后台终端执行 `node start.cjs`，保留进程直到用户完成录制。以工作台出现为启动成功。不能运行本地程序时说明限制，不声称已开始监测或录制。
3. 首次运行会新建专用 Chrome 配置。用户自己登录和验证。常用账号和外观保存在本机，重开后恢复监测。不要读取或分享登录凭据、浏览器配置或工作台私密链接。右上角切换暖白和深蓝，只影响界面。

## 监测与录制

- “实时监控 → 添加直播间”接受抖音数字房间号、快手直播间账号标识或电脑端直播间链接。最多 8 个账号。缺少目标时询问平台和链接。仅想试用时点“体验双路演示”，在演示页开启测试音并模拟开播或下播。
- 按请求选择“立即录制”或“开播自动录”。由用户逐路在 Chrome 中选择对应的直播间标签页并勾选分享标签页音频。不可代替用户授权。录制范围是整个标签页。核对计时器和文件大小增长后再报告录制中。值守等待时尚未写入录像。
- 保持工作台和直播间标签页打开，避免休眠、刷新及切换主播。确认下播后自动模式保存本场并继续值守。“待确认”时检查播放器，必要时手动停止。重启后需要重新授权。
- 指标和弹幕取自网页显示的内容，可能缺失。可展开“弹幕与采集详情”校准。若提示没有声音，检查播放器静音和共享音频，先试录并回放确认。

## 保存与核查

按账号点“停止并保存”或“停止并取消值守”，等保存完成后才能关闭。到“历史录制”打开对应文件夹。默认在 ~/Movies/直播录制，每场含 MP4 或 WebM、直播数据.csv、弹幕.jsonl、弹幕.srt 和场次信息.json。核对场次状态、文件大小和回放后再报告结果。不要上传录像、弹幕或账号列表。
