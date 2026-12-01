# 小米焦点通知 / 超级岛

内部版本 16 通过官方客户端扩展接口附加焦点通知数据；**不表示 Daily Tasks 已取得小米服务权益或能在任意手机上显示超级岛**。实际显示仍需在用户的小米 18 上验证。

官方文档（2026-12-01 查阅）：

- [开发指南](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=2131)
- [接入流程](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=2132)
- [准入原则](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=2140)

## 本地实现

读取 `notification_focus_protocol`：2 表示 OS2 焦点通知，3 表示 OS3 超级岛。未检测到支持或 OS1 时保留标准通知。

附加 `miui.focus.param`（`param_v2`）、`miui.focus.actions` 和 `miui.focus.pics`，使用文本组件、停止动作、OS3 图文摘要和 AOD 文案。普通通知和锁屏公开通知保留停止操作；公开版本隐藏事项名称，具体隐私显示服从系统策略。使用不可变 PendingIntent，不导出停止接收器、不使用自定义 intent URI。

`filterWhenNoPermission=false` 在焦点权限不足时保留普通通知，不绕过权限。系统拒绝发布扩展时会重试标准通知。停止时取消同一通知 ID，按官方接口同时结束焦点/岛通知。

后台调用官方 `content://miui.statusbar.notification.public` 的 `canShowFocus`，传本应用包名；查询失败显示未知，不当作授权成功。不会上传事项或设备标识。

## 正式开通需要项目所有者完成

1. 注册认证小米开发者，创建应用、完善资料并上传 APK 供审核。官方开通入口要求选择在架应用。
2. 开通超级岛服务，配置当前官方 APK 的签名证书指纹，取得平台分配的 App ID。
3. 提报真实场景：「用户主动设置的日程事项到点提醒，仅响铃期间显示，停止后结束」。原生闹钟、系统倒计时等已覆盖场景在准入限制中，日程事项场景能否通过由小米审核决定。
4. 通过场景与方案审核后，添加测试设备白名单联调。官方要求按 OAID 添加，每应用最多 10 台、有效期 30 天；只在官方后台填写，不存入公开仓库。
5. 提供实际 App ID 后，配置 Manifest 的 `com.xiaomi.xms.APP_ID`，正式签名的 `com.xiaomi.xms.BUILD_TYPE_DEBUG=false`。目前没有真实 App ID，因此没有填入占位或其他应用 ID。
6. 提交正式 APK 完成上线验证、取得权益后发版。OS2 联调工具和临时权限另按官方流程申请。

本实现不接入 MIPUSH、不上传数据、不更改应用包名、不借用测试应用身份、不修改系统白名单。缺少授权或权益时，不能强制上岛；通知登记存在也不能证明桌面或锁屏已显示。
