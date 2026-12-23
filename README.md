# lazyclash 官网

lazyclash 的官网、使用指南和交互演示。站点使用 Astro 与 Starlight 构建，部署后地址为 <https://lazyclash.pages.dev/>。

## 本地开发

需要 Node.js 22.23.4 或更高版本。

```sh
npm ci
npm run dev
```

开发服务器默认运行在 <http://127.0.0.1:4321/>。中文文档入口为 [/guide/](http://127.0.0.1:4321/guide/)，英文入口为 [/en/guide/](http://127.0.0.1:4321/en/guide/)。开发模式按文档标题、简介和章节搜索。要验证 Pagefind 全文索引，先构建再执行 `npm run preview`。

## 检查与构建

```sh
npm run check
npm run build
npm test
```

构建产物位于 `dist/`。`npm test` 会重新构建站点并启动 Playwright。已安装 Google Chrome 时，可用 `PLAYWRIGHT_CHANNEL=chrome npm test`。

## 维护指南

- 中英文页面分别放在 `src/content/docs/guide/` 和 `src/content/docs/en/guide/`。两种语言使用相同的文件名，`title` 和 `description` 也用于指南目录和站内搜索。
- 新增页面时，同步更新 `astro.config.mjs` 的侧栏、两种语言的 `index.mdx`、`GuideList.astro` 的图标和 `tests/i18n.spec.ts` 的路由清单。标题变更时核对 `src/i18n/locale.ts` 的中英锚点。
- 字体推荐由 `FontNotice.astro` 共用，三种本地系统的配置步骤在 `FontSetup.astro`。更新 Nerd Fonts 时，一起核对官方发行标签、等宽 Regular 字体与完整包链接，并运行 `tests/font-setup.spec.ts`。
- 首屏沿用页面纯色背景，终端演示初始即以完整宽度显示。调整布局时检查桌面和手机首屏可见的节点列表、深浅配色和无脚本访问。
- 调整首屏字标或介绍时，在本地服务运行期间执行 `node scripts/share-cards.mjs http://127.0.0.1:4321/`，检查中英文分享图。分享图右侧保留终端截图的原始像素。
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
