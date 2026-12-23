---
title: 命令行参考
description: 用命令管理服务，读取 JSON 状态，检查内核与本机控制 API。
---

执行 `lazyclash --help` 查看命令树。标准输入和输出都是终端时，直接运行 `lazyclash` 会打开 TUI。可以用 `--lang auto`、`--lang en` 或 `--lang zh-Hans` 指定本次运行的界面语言。

## 适合自动化的命令

无需终端界面就能读取状态。查某个子命令的参数时，在命令后加 `--help`，例如 `lazyclash core install --help`。

| 命令 | 用途 |
| --- | --- |
| `lazyclash status` | 输出当前实例、Mihomo、代理和 TUN 状态。 |
| `lazyclash status --json` | 以 JSON 输出同一份状态快照。 |
| `lazyclash doctor` | 诊断服务、本机控制 API 和 TUN 问题。 |
| `lazyclash --version` | 只输出客户端版本。 |
| `lazyclash about` | 显示项目信息，在交互终端还会打开「关于」界面。 |
| `lazyclash completion bash` | 输出 Bash 补全脚本。也可换成 `zsh`、`fish` 或 `powershell`。 |
| `lazyclash --help` | 显示命令和全局选项。 |

`status` 成功表示拿到了状态快照。没有安装或已经停止的内核也可以正常返回。需要用退出码做检查时，参见[非交互使用](#非交互使用)。

## 终端代理

在交互式 Bash、Zsh 或 Fish 中执行 `lazyclash on`，为当前 Shell 开启终端代理。Mihomo 已停止时会自动启动。执行 `lazyclash off` 清除由 lazyclash 管理的变量。如果还要停止当前实例的 Mihomo，可执行 `lazyclash off --stop`。

命令会通过已安装的 Shell 集成，在下一个提示符更新环境。当前 Shell 尚未加载集成时，lazyclash 会打印 `source` 命令。请在同一终端执行它，再使用代理。同一行中写在 `lazyclash on` 后面的命令仍会读到旧环境。

`on` 和 `off` 只切换当前会话的终端代理，不改变新终端默认值、系统代理开关或 TUN 偏好。`off --stop` 还会停止内核，所有使用该实例的应用都会断开连接。

## 内核管理

`core` 命令组负责管理 Mihomo 和它的服务。

| 命令 | 用途 |
| --- | --- |
| `lazyclash core start` | 启动当前实例的 Mihomo。 |
| `lazyclash core stop` | 停止 Mihomo，并断开它管理的连接。 |
| `lazyclash core restart` | 重启 Mihomo，并断开它管理的连接。 |
| `lazyclash core enable` | 开启 systemd 自启。用户实例需先启用 [linger](../background/#注销后继续运行)。 |
| `lazyclash core disable` | 关闭 systemd 自启。 |

启停内核会保留终端代理请求、TUN 偏好和当前订阅。在本机桌面执行停止操作时，lazyclash 会在确认内核停止后尝试恢复[原来的桌面代理设置](../proxy/#桌面应用)。再次启动内核后，如需系统代理，请手动开启。使用[内置监护进程](../background/#内核由谁托管)时没有自启开关。

## 安装与升级

`lazyclash core install` 安装或更换 Mihomo，不重启正在运行的服务。用 `--core-version vX.Y.Z` 指定稳定版，或用 `--bin` 指定本地文件，两者互斥。需要替换同一版本时加 `--reinstall`。

加 `--dry-run` 可预览计划，不会安装或替换内核。预检仍可能联网、创建锁文件或临时文件。配合 `--bin` 时还会执行指定文件的 `-v` 检查版本，请只使用可信文件。

首次在线安装 Mihomo 时，`lazyclash core install` 优先使用已保存的下载设置。没有设置时，会沿用安装 lazyclash 时选定的镜像。下面的参数只对本次安装生效。

**直连**，适合可以直接访问 GitHub 的网络。

```sh
lazyclash core install --download-method direct
```

**环境代理**，使用当前环境中的 `HTTPS_PROXY` 或 `ALL_PROXY`，并遵循 `NO_PROXY`。

```sh
lazyclash core install --download-method environment
```

**GitHub 加速**，请先把示例地址替换为可信的[候选镜像地址](../start/#候选镜像地址)。

```sh
lazyclash core install --download-method accelerated \
  --acceleration-prefix https://mirror.example/
```

**指定代理**，按已有代理的协议选择一条，替换为实际监听地址。避免在命令历史中留下凭据。

```sh
lazyclash core install --download-method proxy \
  --download-proxy http://127.0.0.1:8080
```

```sh
lazyclash core install --download-method proxy \
  --download-proxy socks5://127.0.0.1:1080
```

**本地安装**，将示例路径换为 Mihomo 可执行文件的绝对路径。

```sh
lazyclash core install --bin "$HOME/bin/mihomo"
```

执行 `lazyclash core upgrade --check` 查询已安装和可用版本。`--channel alpha` 只支持检查。在自动化环境中执行 `lazyclash core upgrade --yes`，确认升级以及运行中服务的重启。不带 `--yes` 时，交互式升级会请求确认。停止状态的服务升级后仍保持停止。

运行 `lazyclash core uninstall` 并确认后，客户端会自动停止 Mihomo、关闭自启，再卸载当前实例的内核和服务。订阅和通用设置会保留。请先核对[代理和 TUN 状态](../updates/#卸载前的检查)。

`lazyclash upgrade --check` 查询客户端版本。允许自更新时，`lazyclash upgrade --yes` 确认替换客户端文件。详见[更新与卸载](../updates/)。

## 状态与诊断

页面显示异常时先执行 `lazyclash status`。它会在信息可用时输出实例作用域、服务托管方式、已安装和正在运行的版本、代理地址、控制 API 状态、当前订阅、路由模式、TUN 状态和终端代理状态。

当 Mihomo 启动失败、本机控制 API 无法访问、TUN 授权失败，或用户服务可能在注销后停止时，执行 `lazyclash doctor`。如报告服务失败，请[按实例检查服务状态](../troubleshoot/#内核启动不了)。

## 非交互使用

安装了 `jq` 时，可以只读取关心的字段。字段名区分大小写。完整快照可能含有订阅名称、网络地址等信息，不要原样写入公开日志。

```sh
lazyclash status --json | jq '{scope: .Capabilities.scope, active: .Service.Active, port: .MixedPort}'
```

在 Bash 脚本中，下面的检查要求已安装、服务活跃、服务和控制 API 均无报错。它不会测试某个网站能否访问。

```bash
set -o pipefail
lazyclash status --json | jq -e '
  .Installed and .Service.Active and
  (.ServiceError == "") and (.APIError == "")
' >/dev/null
```

`pipefail` 会让管道保留前面命令的失败，`jq -e` 在条件为假时返回非零。若还要验证终端代理，请[单独发起请求](../proxy/#验证请求)。

客户端命令正常完成返回 `0`，一般执行错误返回 `1`，参数用法错误返回 `2`。无人值守的更新检查使用 `--check`，不能与 `--yes` 同时使用。

从 v0.2.0 起，脚本卸载内核必须显式执行 `lazyclash core uninstall --yes`（简写为 `-y`）。仅通过管道传入 `y` 会以状态码 `2` 退出，内核和自启状态保持不变。

所有命令都作用于当前实例。使用 `sudo` 执行命令时，操作的是独立的系统实例，不会读取调用用户的订阅和偏好。执行具体命令的 `--help` 可以查看当前选项和默认值。
