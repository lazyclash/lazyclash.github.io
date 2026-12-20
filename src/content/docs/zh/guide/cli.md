---
title: 命令行参考
description: 通过脚本、交互式 Shell 或服务管理器使用 lazyclash。
---

执行 `lazyclash --help` 查看命令树。标准输入和输出都是终端时，直接运行 `lazyclash` 会打开 TUI。可以用 `--lang auto`、`--lang en` 或 `--lang zh-Hans` 指定本次运行的界面语言。

## 适合自动化的命令

以下命令适合脚本和健康检查。

| 命令 | 用途 |
| --- | --- |
| `lazyclash status` | 输出当前实例、Mihomo、代理和 TUN 状态。 |
| `lazyclash status --json` | 以 JSON 输出同一份状态快照。 |
| `lazyclash doctor` | 诊断服务、本机控制 API 和 TUN 问题。 |
| `lazyclash about` | 输出客户端版本和项目信息。 |
| `lazyclash --help` | 显示命令和全局选项。 |

`status` 和 `doctor` 不需要交互式 TUI。输出跟随本次选择的语言。命令无法完成或发现已报告的问题时会返回非零退出状态。

## 终端代理

在交互式 Bash、Zsh 或 Fish 中执行 `lazyclash on`，为当前 Shell 开启终端代理。Mihomo 已停止时会自动启动。执行 `lazyclash off` 清除由 lazyclash 管理的变量。如果还要停止当前实例的 Mihomo，可执行 `lazyclash off --stop`。

命令会通过已安装的 Shell 集成，在下一个提示符更新环境。当前 Shell 尚未加载集成时，lazyclash 会打印 `source` 命令。请在同一终端执行它，再使用代理。同一行中写在 `lazyclash on` 后面的命令仍会读到旧环境。

`on` 和 `off` 只作用于当前会话，不会切换系统代理、启用 TUN 或改变新终端默认值。需要这些设置时，请打开 TUI 的「代理设置」。

## 内核管理

`core` 命令组负责管理 Mihomo 和它的服务。

| 命令 | 用途 |
| --- | --- |
| `lazyclash core start` | 启动当前实例的 Mihomo。 |
| `lazyclash core stop` | 停止 Mihomo，并断开它管理的连接。 |
| `lazyclash core restart` | 重启 Mihomo，并断开它管理的连接。 |
| `lazyclash core enable` | 在支持的作用域中启用 systemd 自启。 |
| `lazyclash core disable` | 关闭 systemd 自启。 |

启停内核不会改变终端代理请求、系统代理、TUN 偏好或当前订阅。没有 systemd 的主机会使用内置监护进程。该托管方式不提供自启开关。

## 安装与升级

执行 `lazyclash core install` 安装或更新 Mihomo，不重启正在运行的服务。可以添加 `--core-version vX.Y.Z` 选择稳定版，添加 `--bin /绝对路径/mihomo` 安装本地可执行文件，或添加 `--dry-run` 只查看计划而不写入文件。

执行 `lazyclash core upgrade --check` 查询已安装和可用版本。在自动化环境中执行 `lazyclash core upgrade --yes`，确认升级以及运行中服务的重启。不带 `--yes` 时，交互式升级会请求确认。停止状态的服务升级后仍保持停止。

停止 Mihomo 并关闭自启后，可以执行 `lazyclash core uninstall`。卸载只移除当前实例的内核和服务注册，保留已保存的订阅和通用偏好。

`lazyclash upgrade --check` 和 `lazyclash upgrade --yes` 用于升级 lazyclash 客户端，与 `lazyclash core upgrade` 相互独立。

## 状态与诊断

页面显示异常时先执行 `status`。它会在信息可用时输出实例作用域、服务托管方式、已安装和正在运行的版本、代理地址、控制 API 状态、当前订阅、路由模式、TUN 状态和终端代理状态。

当 Mihomo 显示失败、本机控制 API 无法访问、TUN 授权失败，或 systemd 用户服务可能在注销后停止时，执行 `doctor`。如果 `doctor` 报告 systemd 服务失败，请使用客户端账号查看服务日志。

## 非交互使用

在非交互环境中，涉及服务或文件的命令仍保留确认边界。可以用 `--check` 做只读版本查询。只有在自动化流程明确包含重启或替换时，才使用 `--yes`。

所有命令都作用于当前实例。使用 `sudo` 执行命令时，操作的是独立的系统实例，不会读取调用用户的订阅和偏好。执行具体命令的 `--help` 可以查看当前选项和默认值。
