# lazyclash 官网

lazyclash 的官网、使用指南和交互演示。站点使用 Astro 与 Starlight 构建，部署后地址为 <https://lazyclash.pages.dev/>。

## 本地开发

需要 Node.js 22.23.4 或更高版本。

```sh
npm ci
npm run dev
```

开发服务器默认运行在 <http://127.0.0.1:4321/>。

## 检查与构建

```sh
npm run check
npm run build
npm test
```

构建产物位于 `dist/`。

## 部署

推送 `master` 或手动运行 **Deploy website** 工作流即可部署到 GitHub Pages。Cloudflare Pages 和 Vercel 使用同一个仓库，构建命令为 `npm run build`，输出目录为 `dist`。

## 目录

- `src/pages/` 首页和安装脚本入口
- `src/content/docs/` 中英文使用指南
- `src/components/` 页面组件
- `public/` 静态资源
- `scripts/install.sh` 在线安装脚本

主项目位于 <https://github.com/lazyclash/lazyclash>。
