# 从源码运行和构建

## 网页预览

安装 Node.js 20 或更新版本，在项目根目录运行：

```sh
npm start
```

打开 http://127.0.0.1:4173 。无需安装 npm 依赖。页面数据保存在当前浏览器中；网页不支持关闭浏览器后的后台提醒。

```sh
npm test
python -B -m unittest discover -s tests -p "test_*.py"
```

## Android APK（Windows）

要求 Python 3.12+、JDK 17、Android SDK Platform 35 和 SDK Build Tools 35.x。可通过 Android Studio SDK Manager 或 Android SDK 命令行工具安装；本仓库不附带这些第三方工具。

在 PowerShell 中指定工具位置，然后运行：

```powershell
$env:JAVA_HOME = 'C:\path\to\jdk-17'
$env:ANDROID_HOME = 'C:\path\to\Android\Sdk'
python android/build.py
```

构建脚本同时兼容原维护环境的 `work/toolchain/` 目录。环境变量优先，支持用 `ANDROID_BUILD_TOOLS` 指定具体 Build Tools 目录。

结果位于 `outputs/Daily-Tasks-v<版本>.apk`，并生成 `SHA256SUMS.txt` 和对应的构建源码清单。脚本完成资源打包、Java 编译、D8 转换、zipalign 和签名验证；不依赖 Gradle。

首次构建会在本机 `android/signing/` 创建新的开发签名。此目录及密码文件不提交。其他人的新签名无法覆盖安装官方签名 APK；请使用独立测试设备、卸载测试版，或调整包名。官方维护者必须沿用原私钥，并离线备份签名文件。

项目内的第三方参考素材不受本项目 MIT 许可证覆盖，详见 `THIRD_PARTY_NOTICES.md`。发布衍生应用前请核实或替换对应素材。
