---
title: 更新与卸载
description: 从旧版升级 lazyclash，单独更新 Mihomo，或按安装渠道移除客户端。
---

lazyclash 是管理程序，Mihomo 是实际处理流量的内核。它们有各自的版本号。更新订阅或代理集合只会刷新配置或成员。

## 检查两个版本

运行 `lazyclash --version` 查看客户端版本。如果是 **v0.2.0 或更早版本**，请直接[按安装渠道升级](#按安装渠道更新客户端)。

以下命令分别检查客户端和内核是否有更新。它们会查询远端版本，不会替换文件或重启服务。

```sh
lazyclash upgrade --check
lazyclash core upgrade --check
```

在界面中，点击侧栏顶部的项目名进入「关于」，按 `U` 检查客户端更新。要检查 Mihomo，打开「设置 → 内核管理 → 内核版本」。下载失败时检查「通用设置」中的[资源下载方式](../settings/#通用偏好)。

## 按安装渠道更新客户端

先运行 `command -v lazyclash` 确认程序路径，沿用原来的安装渠道。

**从 v0.2.0 或更早版本升级时，请先通过原渠道更新一次。** v0.2.0 只查找 `.tar.gz`，无法自动安装新的单文件 `.gz`。v0.1.0 还可能因仓库迁移而无法检查更新。

在线安装的用户请用原账号重新运行[安装命令](../start/#安装-lazyclash)。离线安装、npm 和 Homebrew 按下表对应行操作。

| 安装渠道 | 更新方式 |
| --- | --- |
| 已支持 `.gz` 的用户版 `~/.local/bin/lazyclash` | 运行 `lazyclash upgrade`，核对版本后确认 |
| 离线安装 | [校验并解压新版](../start/#离线安装)，用原账号重新执行 `install`，安装到原路径 |
| npm | `npm install -g lazyclash@latest` |
| Homebrew | `brew upgrade --cask nelvko/tap/lazyclash` |
| 源码构建 | 更新本地代码后重新运行 `make build` |
| 系统安装到 `/usr/local/bin` | 由管理员重新运行官网脚本或执行离线安装。支持 `.gz` 后也可运行 `sudo /usr/local/bin/lazyclash upgrade` |

更新后重新打开终端，运行 `lazyclash --version` 核对版本。运行 `lazyclash upgrade --check` 确认能检查更新。

支持单文件 `.gz` 的新版客户端也可通过可信 HTTPS 镜像升级。镜像可能同时提供程序和校验清单，确认前请核对地址。HTTP 镜像仅支持检查。若只想本次直连，可执行以下命令。

```sh
lazyclash upgrade --download-method direct
```

自动替换不可用时，按提示使用原渠道或重新[核验发行包](../start/#离线安装)。请勿用 sudo 执行家目录里的程序。

## 更新或更换内核

| 操作 | 内核原本在运行 | 内核原本已停止 |
| --- | --- | --- |
| `lazyclash core upgrade` 有可用更新且已确认 | 升级后重启并验证，会中断连接 | 安装后仍停止 |
| `lazyclash core install` 或「更换版本」 | 保留当前进程，手动重启后才使用新文件 | 下次启动时使用新文件 |

运行 `lazyclash core install --dry-run` 可预览安装计划。离线更换时，在「更换版本」中选择本地内核，填入可信 Mihomo 可执行文件的绝对路径。配置引用的远端资源仍可能需要联网。更多示例见[安装与升级](../cli/#安装与升级)。

如果「已安装」与「运行中」版本不同，等到可以中断连接时再重启。之后运行 `lazyclash status` 核对版本和控制 API 状态。未能启动时先运行 `lazyclash doctor`，再[排查内核启动问题](../troubleshoot/#内核启动不了)。

## 卸载前的检查

以下步骤适用于 v0.2.0 及以上版本。如果仍在使用 v0.1.0，卸载前需先运行 `lazyclash core stop`，已启用自启时还需运行 `lazyclash core disable`。

1. 用 `lazyclash status` 确认操作的实例。系统实例和用户实例各自独立。
2. 先关闭使用这一端口的终端和桌面代理，检查是否有其他应用仍在使用。已授权用户 TUN 时，先关闭虚拟网卡，需要彻底撤权时再选择[撤销授权](../permissions/#用户首次开启)。
3. 在「设置 → 内核管理 → 内核版本」选择「卸载 Mihomo」，或运行 `lazyclash core uninstall`。核对实例后再确认，现有代理连接会中断。

从 v0.2.0 起，确认后会自动停止 Mihomo、关闭该服务的自启，再移除当前实例的内核、服务注册和内核运行设置。**订阅、通用设置和 lazyclash 客户端都会保留**。账号的 linger 状态不变。

非交互卸载请用 `lazyclash core uninstall --yes`。省略 `--yes` 时命令会以状态码 `2` 退出，不会停止或卸载内核。

## 卸载客户端

移除 lazyclash 可执行文件会保留实例数据。如果也要移除 Mihomo，请先完成[内核卸载](#卸载前的检查)。只切换客户端安装渠道时，可以保留内核和订阅。

| 安装渠道 | 移除方式 |
| --- | --- |
| 在线或手动安装 | 用 `command -v lazyclash` 核对路径，只移除自己安装的 `~/.local/bin/lazyclash`。系统安装的 `/usr/local/bin/lazyclash` 由管理员处理 |
| npm | `npm uninstall -g lazyclash` |
| Homebrew | `brew uninstall --cask nelvko/tap/lazyclash` |
| 源码构建 | 移除构建生成的 `./bin/lazyclash` |
