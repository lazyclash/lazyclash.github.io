# lazyclash 官网

lazyclash 的官网、使用指南和交互演示。站点使用 Astro 与 Starlight 构建，部署后地址为 <https://lazyclash.pages.dev/>。

## 本地开发

需要 Node.js 22.23.4 或更高版本。

```sh
npm ci
npm run dev
```

开发服务器默认运行在 <http://127.0.0.1:4321/>。中文文档入口为 [/guide/](http://127.0.0.1:4321/guide/)，英文入口为 [/en/guide/](http://127.0.0.1:4321/en/guide/)。

按 `Ctrl+K` 或 `⌘K` 打开文档搜索，用 `↑` 和 `↓` 选择结果，按 `Enter` 打开，按 `Esc` 返回。开发模式按文档标题、简介和章节搜索。先构建再执行 `npm run preview` 可验证完整的 Pagefind 索引。访客输入搜索词后才会加载索引，常用入口和直达链接无需等待索引。

## 检查与构建

```sh
npm run check
npm run test:installer
npm run build
npm test
```

构建产物位于 `dist/`。`npm test` 会重新构建站点并启动 Playwright。已安装 Google Chrome 时，可用 `PLAYWRIGHT_CHANNEL=chrome npm test`。

## 安装脚本

本仓库的 [`scripts/install.sh`](scripts/install.sh) 负责下载、校验和安装 lazyclash。构建时，`/install.sh` 和 `/zh/install.sh` 默认使用中文，`/en/install.sh` 默认使用英文。三个入口仅在默认语言上有差异，用户传入的 `--lang` 优先。

`npm run test:installer` 需要 Python 3.9 或更高版本。测试使用本地发行包和伪终端，覆盖换源、断点续传、进度显示、程序自检、冲突检查和 PATH 提示。脚本按校验清单识别单文件 `.gz` 和旧版 `.tar.gz`，只安装 `lazyclash`，不会执行旧包中的脚本。

在专用 Linux 虚拟机中以普通用户运行以下命令，验证 root 和 sudo 安装。需要免密 sudo、挂载命名空间、`dash`、`bash` 和 `/usr/bin/curl`。测试将系统安装目录、实例数据和下载请求隔离在私有挂载中。默认使用本地测试包，也可传入本机架构的可信稳定版归档，旁边须有同版本的 SHA256SUMS。

```sh
./scripts/verify-install-linux.sh
./scripts/verify-install-linux.sh /path/to/lazyclash_v0.3.0_linux_arm64.gz
./scripts/verify-install-linux.sh /path/to/lazyclash_v0.2.0_linux_arm64.tar.gz
```

发布首个 `.gz` 版本前，先部署官网，再用旧版和新版包验证上述入口。v0.2.0 的内置升级只支持 `.tar.gz`，现有用户需通过原渠道更新一次。

## 维护指南

- 中英文页面分别放在 `src/content/docs/guide/` 和 `src/content/docs/en/guide/`。两种语言使用相同的文件名，`title` 和 `description` 也用于指南目录和站内搜索。
- 新增页面时，同步更新 `astro.config.mjs` 的侧栏、两种语言的 `index.mdx`、`GuideList.astro` 的图标和 `tests/i18n.spec.ts` 的路由清单。标题变更时核对 `src/i18n/locale.ts` 的中英锚点。
- 常用问法和直达章节在 `src/components/Search.astro` 中维护，检索与键盘操作位于 `src/scripts/search.ts`。调整章节或演示页顺序时，核对 `Home.astro` 中对应的指南链接，运行 `tests/i18n.spec.ts` 检查两种语言。
- 字体推荐由 `FontNotice.astro` 共用，三种本地系统的配置步骤在 `FontSetup.astro`。更新 Nerd Fonts 时，一起核对官方发行标签、等宽 Regular 字体与完整包链接，并运行 `tests/font-setup.spec.ts`。
- 首屏沿用页面纯色背景，终端演示初始即以完整宽度显示。调整布局时检查桌面和手机首屏可见的节点列表、深浅配色和无脚本访问。
- 调整首屏字标或介绍时，在本地服务运行期间执行 `node scripts/share-cards.mjs http://127.0.0.1:4321/`，检查中英文分享图。分享图右侧保留终端截图的原始像素。
- 首次使用演示按安装、校验、下载 GeoData 和导入订阅的顺序播放。可对照主仓库 `scripts/onboarding-pty.py` 的 `phases`、`geo-cancel` 和 `import` 场景检查 120×32 和 80×24 两种布局。终端内的湖景在「关于」页。
- 首装页用 `Tab` / `Shift+Tab` 切换控件，`L` 切换安装面板语言，`Ctrl+T` 或点击底栏提示控制底栏。手动选择来源或下载方式会暂停播放。路径、版本和地址仅用于模拟，不读文件、不请求下载。取消内核安装会返回表单，取消 GeoData 下载则保留安装结果。回归测试见 `tests/first-run.spec.ts`。
- 指南截图和演示只使用脱敏示例。测试覆盖页面链接、章节切换、键盘和触屏操作、窄屏表格与无脚本访问。

## 部署

推送 `master` 或手动运行 **Deploy website** 工作流即可部署到 GitHub Pages。Cloudflare Pages 和 Vercel 使用同一个仓库，构建命令为 `npm run build`，输出目录为 `dist`。

## 目录

- `src/pages/` 首页和安装脚本入口
- `src/content/docs/` 中英文使用指南
- `src/components/` 页面组件
- `public/` 静态资源
- `scripts/install.sh` 在线安装脚本

主项目位于 <https://github.com/lazyclash/lazyclash>。

## 官网统计

仅在 `https://lazyclash.pages.dev` 上报自定义事件。Cloudflare Pages 的生产分支为 `master`。在项目的 Metrics 中启用 Web Analytics，查看页面浏览量、访问次数和来源。自定义事件单独使用 Settings → Bindings 中的 Analytics engine 绑定 `SITE_EVENTS`，数据集名为 `lazyclash_site_events`。更改绑定或开启 Web Analytics 后需重新部署。

只让 `/api/site-event` 走 Pages Functions。事件按固定值写入四列，依次为事件名、页面（home 或 quickstart）、语言（zh 或 en）和安装方式（仅复制事件填写）。不写入命令、演示内容、完整网址、IP 或用户标识。统计失败不影响正常操作。

| 事件 | 计数条件 |
| --- | --- |
| `demo_start` | 每次加载首页后，首次操作演示控件、使用演示快捷键或启动引导，合计至多一次 |
| `install_copy` | 成功复制在线、加速、npm、Homebrew 或源码安装命令，排除启动命令和单独的镜像地址 |
| `download_click` | 点击安装区的发行包按钮，表示跳转 GitHub Releases 的意向 |
| `quickstart_view` | 加载中英文快速开始页，页内锚点切换不重复计数 |

可通过 [Analytics Engine SQL API](https://developers.cloudflare.com/analytics/analytics-engine/sql-api/) 汇总最近 7 天的事件，使用 `_sample_interval` 修正采样。事件由浏览器上报，可能被拦截、重复或伪造，无法据此推算唯一用户或安装成功数。

```sql
SELECT blob1 AS event_name, blob2 AS page, blob3 AS lang, blob4 AS method,
       SUM(_sample_interval) AS events
FROM lazyclash_site_events
WHERE timestamp >= NOW() - INTERVAL '7' DAY
GROUP BY event_name, page, lang, method
ORDER BY events DESC
```
