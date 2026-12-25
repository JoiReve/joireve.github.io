# Open Archive

公开的个人学习档案：记录正在学习、练习和做的内容，给未来的自己回看。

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
hugo server -D
```

打开 <http://localhost:1313/>。`-D` 表示同时显示 `draft: true` 的草稿。

构建自检（输出到 `public/`，已被 git 忽略）：

```bash
hugo --gc --minify
```

## 写一篇新文章

1. 新建 page bundle（每篇文章一个目录，图片放在同目录）：

   ```bash
   hugo new content posts/<英文-slug>/index.md
   ```

2. 编辑 front matter：

   ```toml
   +++
   date = '2026-12-26T10:00:00+08:00'
   draft = true
   title = '中文标题'
   description = '一句话摘要（列表页和搜索里显示）'
   tags = ['项目名', 'v0.3']
   +++
   ```

   - 需要数学公式时加一行 `math = true`（KaTeX）。
   - `draft = true` 时只有本地 `hugo server -D` 可见，push 后不会发布；确认要发布再改成 `false`。
   - `tags` 按「项目 + 版本」写，方便以后检索。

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
├── content/
│   ├── about.md                  # 关于页
│   ├── archives.md               # 归档页（layout: archives）
│   ├── search.md                 # 搜索页（layout: search）
│   ├── tags/_index.md            # 标签总览页
│   └── posts/<slug>/index.md     # 文章（page bundle，图片同目录）
├── assets/css/extended/custom.css            # 自定义样式（表格横滚）
├── layouts/partials/extend_head.html         # 按 math: true 加载 KaTeX
├── layouts/partials/extend_footer.html       # 图片点击放大（medium-zoom）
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
