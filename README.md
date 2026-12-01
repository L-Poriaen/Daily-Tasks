# Daily Tasks

Daily Tasks 是面向 Android 的个人日程与待办管理应用。事项和日历共用本机数据，提供清单、四象限、月 / 周 / 三日 / 日视图，也可在浏览器中预览。

[下载最新 APK](https://github.com/L-Poriaen/Daily-Tasks/releases/latest) · [构建说明](docs/BUILD.md) · [发布流程](docs/RELEASING.md) · [MIT 许可证](LICENSE)

当前源码版本：**1.0.0**。Android 8.0 及以上，针对小米 / HyperOS 提供后台提醒设置入口。

## 功能

- 日程与闲散待办：已选日期的事项进入日程，无日期的事项进入闲散待办；支持全天、时间点、时间段、跨天和多日期。
- 四象限分类、清单置顶和优先级 / 时间排序；备注、多行子计划、逐项完成与折叠。
- 月、周、三日和日视图，日历与列表同步；支持重复、提前 / 延后提醒和统计。
- Android 系统闹钟、后台及锁屏提醒、通知停止按钮、原生锁屏闹钟页面和自选铃声。短铃声循环到 30 秒，长铃声完整播放，振动保持相同时长。
- 本地保存、JSON 导出 / 导入；固定 GitHub 更新渠道、APK 校验、历史版本下载。

应用没有账号或云同步服务。事项不上传到 GitHub；GitHub 用于发布源码和安装包。更换设备或卸载前请导出备份，音频文件不包含在事项备份中。

## 运行与开发

```sh
npm start
# 浏览器访问 http://127.0.0.1:4173
npm test
```

Node.js 20+，无需 npm 安装依赖。Android 原生代码位于 `android/src/`；Windows APK 构建需要 Python、JDK 17 和 Android SDK 35，详见 [构建说明](docs/BUILD.md)。

```text
app.js / core.js / style.css   页面、事项规则与样式
preferences.js / ringtone.js  更新渠道与网页音频
stats*.js / task-gestures.js   统计与长按交互
android/                     原生提醒、锁屏、下载、资源及构建脚本
assets/                      字体、图标、音频和农历依赖
scripts/                     源码提交、构建校验与 GitHub 发布
tests/                       JavaScript、Python、Java 测试
docs/                        构建和维护说明
```

## 安装与提醒

官方 APK 沿用同一签名，可覆盖安装保留数据。其他开发者自行签名的包不能覆盖官方包。

后台提醒需允许通知、精确提醒、自启动和无限制省电；锁屏闹钟需允许全屏提醒及系统的锁屏显示权限。系统强行停止应用后请重新打开。不同厂商系统可能限制通知或后台弹窗，原生锁屏交互仍需真机验证。网页关闭后不提供后台提醒。

## 源码与版本发布

从当前版本开始，发布 APK 时自动提交对应源码到本仓库默认分支，并在 Release 说明和更新清单中记录源码提交链接。Release 同时提供 APK、源码 ZIP、说明和校验文件；客户端只展示 APK。旧版标签可能早于源码首次提交，不代表包含完整历史源码。

维护者发布前须先完成构建与源码一致性校验。签名私钥、发布凭据、工具链、构建产物及个人数据不进入源码仓库。详见 [发布流程](docs/RELEASING.md)。

## 许可证与素材

原创代码及文档使用 **MIT**，版权所有者为 L-Poriaen。第三方代码和素材保留各自权利及许可，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。原型阶段参考 APK / 截图中的字体和图标，以及用户提供音频的授权尚未确认，**不纳入 MIT 授权**；发布衍生版本前应取得授权或换用可再分发素材。

欢迎通过 Issues 报告问题，说明应用版本、手机型号、系统版本、复现步骤；分享截图或备份前请去除个人事项与敏感信息。

By ChatGPT 6-Astra