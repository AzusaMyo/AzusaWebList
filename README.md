# AzusaWebList 🌸

[web.azusa.uk](https://web.azusa.uk) 的网址导航，使用原生 HTML、CSS 和 JavaScript，无需构建或安装运行时依赖。

## 本地预览

在仓库根目录运行 `python3 -m http.server 8080 --bind 127.0.0.1`，打开 [首页](http://127.0.0.1:8080/) 或 [本机编辑器](http://127.0.0.1:8080/admin.html)。请用 localhost 或 HTTPS 访问后台，以便使用浏览器的 Web Crypto API。

## 使用

- 按 `/` 或 `Ctrl/⌘ + K` 聚焦搜索，用方向键选择建议，空格分隔的词可以分别匹配名称、描述、网址和分类。站内搜索按回车打开首个结果，无匹配时可手动选择 Google。也能切换到 Google、Bing、百度或 DuckDuckGo。切换后会记住上一次使用的引擎。
- 点卡片上的 ☆ 收藏，再点工具栏「★ 收藏」筛选。收藏、常用次数、主题和排序偏好保存在当前浏览器，不随网站数据发布。
- 按 `?` 查看快捷键，右键网站卡片可复制链接或直接定位到要编辑的网站。随机按钮从当前结果中选择。
- 默认壁纸由 Unsplash 按屏幕尺寸提供。加载失败时使用渐变背景或保留原图。后台可关闭壁纸、毛玻璃和动画。系统开启减少动态效果后会停止花瓣和壁纸轮播。

- 点卡片上的「•••」或右键选择置顶。点分类标题旁的箭头折叠或展开。搜索或筛选收藏期间临时展开匹配项。
- 侧栏可查看或清空最近访问的 20 个网站，手机上从底部「分类」打开侧栏。个性设置中可停用最近访问、选择主题和壁纸、调整密度、描述行数、毛玻璃及花瓣。
- 默认站点图标存放在 `assets/icons/`，来自各站的 favicon，通过 Google S2 获取。浏览时从本站加载，新增网址可指定图片 URL 或使用文字图标。

## 迁移浏览器书签

后台「数据导入导出」中选择浏览器导出的 HTML，再点击「合并书签」。按文件夹路径匹配分类，跳过已有网址和非 HTTP(S) 链接。合并后可撤销。保存包含新导入书签的列表时会暂停自动推送，请检查私人链接后手动推送。HTML 导出包含当前编辑区的全部分类和网址。完整备份请使用 JSON。

## 维护与发布

公开内容在 [assets/data.js](assets/data.js)。保留 `window.SITE_CONFIG` 和 `window.CATEGORIES` 两个赋值，右侧使用 JSON 格式，方便后台导入。分类的 `id` 应唯一，每个网站应有名称和完整的 HTTP 或 HTTPS 网址。例如：

```json
{
  "id": "tools",
  "name": "常用工具",
  "icon": "🧰",
  "sites": [
    { "name": "示例", "url": "https://example.com/", "desc": "示例网站", "icon": "E", "color": "#4285f4" }
  ]
}
```

1. **本机编辑**。首次打开后台会提示设置本机密码。旧版设置过自定义密码的浏览器可以继续使用原密码。这个密码仅用于本机防误操作，无法限制其他访客访问静态文件。请勿在公开数据中填写凭据或私密网址。
2. **备份和预览**。在「数据导入导出」下载 JSON 备份。可导入 JSON、分类数组或后台导出的 data.js。默认保存到当前浏览器，刷新首页查看。本机保存的分类和设置优先于线上文件，检查新版本可使用无痕窗口。恢复默认会清除本机的分类和站点设置，请先备份。
3. **发布**。下载 data.js 替换仓库的 `assets/data.js`，检查差异后提交并推送。也可以配置后台 GitHub 同步。启用自动推送后，每次保存都会尝试提交到指定分支。新保存的 Token 放在当前标签页的会话存储，退出后台后需重新填写。旧版存在 localStorage 的 Token 需重新保存配置或清除。
4. **Cloudflare**。保持现有静态部署配置。使用 Git 集成时确认生产分支与推送分支一致。发布目录应包含 `index.html`、`admin.html`、完整的 `assets/` 和 `_headers`。首次升级需要同时发布这些文件。后续修改样式或逻辑时同步更新两个 HTML 中相应资源的版本参数。

[Cloudflare Pages 的自定义响应头](https://developers.cloudflare.com/pages/configuration/headers/) 在根目录的 [\_headers](_headers) 中配置。此处为 data.js 设置 `Cache-Control: public, no-cache`，让浏览器复用前先验证。发布后可用 `curl -I 'https://web.azusa.uk/assets/data.js?v=4'` 检查实际返回的缓存策略。

## 可选回归测试

需要 Node.js、Chrome 和仅用于测试的 playwright-core。先启动上面的本地服务器，再在另一终端运行以下命令。测试使用临时浏览器环境，拦截外部请求并模拟 GitHub，覆盖首页搜索、收藏、移动端、后台编辑、撤销重做、导入导出和推送次数。

```sh
test_dir=$(mktemp -d)
npm install --prefix "$test_dir" playwright-core
NODE_PATH="$test_dir/node_modules" node tests/smoke.cjs
```

## License

MIT
