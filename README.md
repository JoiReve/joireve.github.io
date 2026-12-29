# Open Archive

公开的个人学习档案：只有一个关键词——“记录”

- 站点地址：<https://joireve.github.io/>
- 技术栈：Hugo（extended）+ [PaperMod](https://github.com/adityatelange/hugo-PaperMod) 主题 + GitHub Actions → GitHub Pages
- 文章全部是 `content/` 下的 Markdown，写文章 = 新建一个 page bundle + `git push`

## 本地环境

需要 [Hugo extended](https://github.com/gohugoio/hugo/releases) **v0.158.0 或更高**（当前使用 v0.173.1）和 git。

```bash
# 首次克隆（含主题子模块）
git clone --recurse-submodules <repo-url>
# 已经克隆过的话，初始化/更新主题子模块
git submodule update --init --recursive
```

验证 Hugo 版本：

```bash
hugo version
```

## 本地预览

```bash
hugo server -D --baseURL http://localhost:1313/ --renderToMemory
```

打开 <http://localhost:1313/>。`-D` 表示同时显示 `draft: true` 的草稿；`--baseURL` 让站内链接指向本地而不是线上（不写的话点导航会跳到 GitHub Pages）；`--renderToMemory` 让预览只渲染在内存里，避免 `hugo --gc --minify` 写 `public/` 时把预览页面覆盖成线上链接。

构建自检（输出到 `public/`，已被 git 忽略）：

```bash
hugo --gc --minify
```

## 用 Obsidian 写作（推荐）

仓库的 `content/` 目录本身就是一个 Obsidian vault：

1. Obsidian → 打开其他仓库 → **打开文件夹作为仓库** → 选择本仓库的 `content` 文件夹
2. 设置 → 文件与链接：
   - **关闭**「使用 [[Wiki 链接]]」（否则图片会写成 `![[...]]`，Hugo 不认）
   - 「内部链接类型」选 **基于当前笔记的相对路径** 或 **尽可能使用短路径**
   - 「附件默认存放路径」选 **当前文件所在文件夹**（拖进来的图片会和文章放一起，Hugo 自动处理）
3. （可选但推荐）社区插件安装 **Templater**，并在 Templater 设置里把「模板文件夹位置」设为 `templates`
4. 新建文章：命令面板（`Ctrl+P`）→ **Templater: Create new note from template** → 选 **一键新建文章** → 依次填：
   - 文章标题（中文）
   - URL 短名（英文小写+连字符，会成为 `/posts/<短名>/`）
   - 标签（空格分隔，可留空；建议「项目 + 版本」，如 `Passerby v0.3`）

   它会自动生成 `content/posts/<短名>/index.md` 并打开，front matter（标题、日期、草稿、标签等）都填好了。
5. 不想装插件也可以：手动在 `content/posts/` 下新建文件夹 → 在里面新建 `index.md`，粘贴 front matter（可参考 `content/templates/文章模板.md`，或用 Obsidian 核心「模板」插件插入该模板）。

在 Obsidian 里改 front matter 就是改 **属性（Properties）** 面板：

- `draft`：勾选 = 草稿，不发布；发布时取消勾选
- `math`：需要数学公式时勾选（启用 KaTeX，正文用 `$...$` / `$$...$$`）
- `tags`：标签列表
- `title` / `date` / `description`：标题 / 发布时间 / 摘要
- `lastmod`：可选，手动指定最后更改时间；不写时按 git 提交时间自动计算

文章的**最后更改时间**不用手动维护：Hugo 会按 git 提交记录自动计算（`enableGitInfo = true`，部署时完整拉取历史），文章页日期旁会显示「更新于 2026年12月27日」（和发布时间同一天时不显示）。如果某篇想手动指定，在 front matter 加 `lastmod: 2026-12-27` 即可，优先于自动值。

写完先在终端 `hugo server -D` 本地预览，确认无误后在 Obsidian 里取消 `draft` 勾选并保存，然后按下面「发布」提交推送。

> Obsidian 里 `{{< figure ... >}}` 短代码不会渲染成图片，属正常现象，站点上会正常显示。

## 写一篇新文章（不用 Obsidian 时）

1. 新建 page bundle（每篇文章一个目录，图片放在同目录）：

   ```bash
   hugo new content posts/<英文-slug>/index.md
   ```

2. 编辑 front matter（YAML）：

   ```yaml
   ---
   title: "中文标题"
   date: 2026-12-26T10:00:00+08:00
   draft: true
   description: "一句话摘要"
   tags: ["项目名", "v0.3"]
   math: false
   ---
   ```

   - 需要数学公式时把 `math` 改成 `true`（KaTeX）。
   - `draft: true` 时只有本地 `hugo server -D` 可见，push 后不会发布；确认要发布再改成 `false`。

3. 正文就是普通 Markdown，支持标题目录（TOC）、代码高亮与复制、表格（窄屏横向滚动）。

4. 插入图片：把图片放进文章所在目录，正文用相对路径引用：

   ```markdown
   ![图片说明](pipeline.png)
   ```

   需要图注时用 `figure` shortcode：

   ```markdown
   {{< figure src="pipeline.png" alt="图片说明" caption="图注文字" >}}
   ```

   图片点击可放大；Hugo 会自动加 lazy load 和宽高属性。

5. 发布：把 `draft` 改成 `false` → 本地 `hugo server` 检查一遍 → 自己 `git commit` + `git push`。

推送 `main` 分支后 GitHub Actions 会自动构建并部署，等待 Actions 变绿后访问线上确认。

## 图片处理约定

- 手机原图很大，不要直接进 git；`originals/` 已被忽略，原图放仓库外或放这里。
- 进仓库的图片先压缩并清除 EXIF（GPS/拍摄地点等个人信息）：

  ```bash
  exiftool -all= -overwrite_original 图片.jpg
  # 或 ImageMagick：
  magick 图片.jpg -strip -resize '2000x2000>' -quality 85 输出.jpg
  ```

## 目录结构

```
.
├── hugo.toml                     # 站点配置（语言、菜单、主题参数）
├── archetypes/default.md         # hugo new content 的 front matter 模板
├── content/                      # Obsidian vault 根目录
│   ├── about.md                  # 关于页
│   ├── timeline.md               # 时间轴页（layout: timeline）
│   ├── tags/_index.md            # 标签总览页
│   ├── templates/                # Obsidian 模板（Hugo 构建时忽略）
│   └── posts/<slug>/index.md     # 文章（page bundle，图片同目录）
├── assets/css/extended/
│   ├── custom.css                # 自定义样式（表格横滚、时间线、首页列表、404、交互）
│   └── code-light.css            # 亮色主题的代码块配色（米白底 GitHub 风格）
├── assets/js/interactions.js     # 交互脚本（时间轴滚动/提示、阅读进度、TOC 高亮）
├── layouts/
│   ├── index.html                # 首页：标题 + 最近更新
│   ├── timeline.html             # 时间轴页：横向时间轴 + 日期
│   ├── 404.html                  # 中文 404 页
│   └── partials/
│       ├── extend_head.html      # 按 math: true 加载 KaTeX
│       ├── extend_footer.html    # 图片点击放大（medium-zoom）
│       └── post_meta.html        # 文章信息栏（增加「更新于」显示）
├── i18n/zh-cn.yaml               # 中文界面文案（覆盖主题 zh.yaml）
├── static/
│   ├── js/medium-zoom.min.js     # 图片放大库
│   └── katex/                    # 自托管 KaTeX（CSS/JS/字体）
├── themes/PaperMod               # 主题 git submodule，不要直接改
└── .github/workflows/pages.yml   # GitHub Actions 部署
```

## 自定义与维护

- 只改站点自己的文件：`hugo.toml`、`content/`、`assets/`、`layouts/`、`i18n/`、`static/`；**不要直接改 `themes/PaperMod/`**。
- 升级主题（跟踪 PaperMod master 最新提交）：

  ```bash
  git submodule update --remote themes/PaperMod
  ```

  升级后跑一遍 `hugo --gc --minify` 确认构建通过；主题要求 Hugo ≥ v0.158.0，两者需匹配。
- 改完配置或模板后先在本地构建通过，再自己 commit/push。

## 部署

- 仓库 Settings → Pages → Source 选择 **GitHub Actions**。
- `.github/workflows/pages.yml` 在 push 到 `main` 或手动触发时运行：钉死 Hugo 版本（与本地一致）、`hugo --gc --minify`、上传并部署到 GitHub Pages。
- 修改 Hugo 版本时同步改两处：本地安装版本和 workflow 里的 `HUGO_VERSION`。
