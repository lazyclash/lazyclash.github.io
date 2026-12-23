---
title: 后台运行
description: 退出界面后让 Mihomo 继续运行，了解服务托管、开机自启和 linger。
---

按 `q` 只退出界面，Mihomo 会继续运行。重新打开 lazyclash 也不会自动启动已停止的内核。关闭终端或断开 SSH 后能否继续运行，取决于托管方式和实例类型。

用 `lazyclash status` 确认当前实例和托管方式。请始终在管理该实例的账号下操作。从源码构建时，请使用 `./bin/lazyclash`。如果通过 SSH 登录，请同时[检查新会话的代理状态](../ssh/#断开后检查服务)。

## 内核由谁托管

| 托管方式 | 最后一个登录会话结束后 | 开机自启 |
| --- | --- | --- |
| systemd [用户实例](../permissions/#用户实例) | 未启用 linger 时，用户服务可能停止 | 启用 linger 和自启后，可在登录前启动 |
| systemd [系统实例](../permissions/#系统实例) | 不受管理账号注销影响 | 支持，无需 linger |
| 内置监护进程 `lazyclash-watch` | 独立运行，仍可能被主机的会话清理策略终止 | 无自启开关，跳过 linger 设置 |

首次安装内核时，由 systemd 引导的主机使用 systemd，其他主机使用内置监护进程。两者都会在内核异常退出后重试。若 systemd 管理器暂时不可用，请先检查对应的服务和登录会话，客户端不会自动切换托管方式。

## 注销后继续运行

**以下步骤仅适用于 systemd 用户实例。** 运行 `loginctl show-user "$(id -un)" -p Linger` 检查当前账号。`Linger=yes` 允许该账号的所有用户服务在注销后继续运行。关闭 Mihomo 自启会保留 linger。

- **希望开机时就启动**：在「设置 → 内核管理」打开「开机自启」。若尚未启用 linger，选择「授权并开启」，按系统提示验证身份。命令行 `lazyclash core enable` 要求先启用 linger。
- **只希望注销后继续运行**：保持自启关闭，执行下方命令启用 linger，再手动启动内核。

```sh
loginctl enable-linger "$(id -un)"
```

## 停止、重启和自启

| 目的 | 界面操作 | 命令行 |
| --- | --- | --- |
| 停止内核 | 「概览」→「停止」 | `lazyclash core stop` |
| 启动内核 | 「概览」→「启动」 | `lazyclash core start` |
| 重启内核 | 「设置 → 内核管理」→「重启」 | `lazyclash core restart` |
| 开机自启 | 「设置 → 内核管理」→「开机自启」 | `lazyclash core enable` 或 `lazyclash core disable` |

- 重启会中断当前连接。
- 手动停止不会关闭自启，也不会立即重启内核。
- 开机自启只适用于 systemd。切换自启不会改变内核当前的运行状态。
- 用户实例显示「自动启动」时，linger 未启用或状态无法确认，内核可能要等登录后才启动。

## 查看状态

```sh
lazyclash status           # 查看内核、终端代理、当前订阅和代理地址
lazyclash status --json    # 输出同样的信息，供脚本读取
lazyclash doctor           # 检查服务和控制 API
```

systemd 默认在一分钟内最多尝试启动 5 次。触发限制后，先[排除启动故障](../troubleshoot/#内核启动不了)，再按实例清除失败状态并启动。下例使用默认服务名。

**用户实例**，在原账号下执行。

```sh
systemctl --user reset-failed lazyclash-mihomo.service
lazyclash core start
```

**系统实例**，以 root 身份使用受信任的系统安装路径。

```sh
systemctl reset-failed lazyclash-mihomo.service
/usr/local/bin/lazyclash core start
```

**内置监护进程**，跳过 `systemctl`，排除故障后运行 `lazyclash core start`。

## 卸载内核

先完成[卸载前的检查](../updates/#卸载前的检查)，再在「设置 → 内核管理 → 内核版本」选择「卸载 Mihomo」，或运行 `lazyclash core uninstall`。

从 v0.2.0 起，确认卸载会自动停止内核并关闭该服务的自启。订阅、通用设置和账号的 linger 状态都会保留。非交互卸载需加 `--yes`。
