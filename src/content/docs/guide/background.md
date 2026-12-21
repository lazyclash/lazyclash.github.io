---
title: 后台运行
description: 退出界面后让 Mihomo 继续运行，了解服务托管、开机自启和 linger。
---

按 `q` 只退出界面，不会停止 Mihomo。关闭终端或断开 SSH 后，systemd 可能因最后一个登录会话结束而停止用户服务。重新打开 lazyclash 也不会自动启动已停止的内核。

本页命令假设 `lazyclash` 已加入 `PATH`。从源码构建时，请使用 `./bin/lazyclash`。

## 内核由谁托管

| 主机环境 | 托管方式 |
| --- | --- |
| 由 systemd 引导 | Mihomo 作为当前用户的 systemd 服务运行，服务名为 `lazyclash-mihomo`。 |
| 没有 systemd | lazyclash 同时运行 `lazyclash-watch`。停止内核时，监护进程也会退出。 |

首次安装内核时会确定托管方式。两种方式都会在内核意外退出后重试。

## 注销后继续运行

想让 Mihomo 在登录前启动，请在「设置 → 内核管理」打开「开机自启」。如果尚未启用 linger，界面会提示授权。选择「授权并开启」并按系统要求验证身份。

linger 允许当前账号的用户服务在注销或断开 SSH 后继续运行。关闭 Mihomo 自启不会关闭 linger。若之后单独关闭 linger，已启用的自启服务通常要等下次登录才启动。

只想在注销后继续运行，不想开机启动时，可以单独启用 linger，再手动启动内核。没有 systemd 的主机跳过这一步。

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
- 手动停止后，内核会保持停止，直到再次启动。开机自启打开时，下次开机仍会启动。
- 开机自启只适用于 systemd，不会改变内核当前的运行状态。
- 如果设置显示为「自动启动」，表示 linger 未启用或状态无法确认，不能保证登录前启动。

## 查看状态

```sh
lazyclash status           # 查看内核、终端代理、当前订阅和代理地址
lazyclash status --json    # 输出同样的信息，供脚本读取
lazyclash doctor           # 检查服务和控制 API
```

systemd 服务在一分钟内连续五次启动失败后，会暂停重试。排除原因后清除失败状态，再启动：

```sh
systemctl --user reset-failed lazyclash-mihomo.service
lazyclash core start
```

## 卸载内核

停止内核并关闭开机自启后，运行 `lazyclash core uninstall`，或在「设置 → 内核管理 → 内核版本」选择卸载。该操作会移除 Mihomo、服务注册和运行设置，但会保留订阅和通用设置。
