# Clipto - 公众号文章剪藏工具

将公众号文章一键保存到 Notion，方便阅读和管理。

## 功能特性

- **文章抓取**：输入公众号文章链接，自动提取标题、正文、图片
- **封面图**：自动提取并设置为 Notion 页面封面
- **Notion 同步**：支持同步到指定 Notion Database
- **历史记录**：查看已保存的文章列表，支持复制链接、删除
- **重置配置**：可在设置页清除所有配置
- **图片转存**：已停用（云存储临时链接默认 24 小时过期，写入 Notion 后反而导致图片失效）

## 技术架构

- **小程序端**：微信小程序 + 云开发
- **云函数**：
  - `fetchArticle`：抓取网页内容，提取标题、正文、封面图
  - `uploadImages`：（已停用，代码保留待改造）将公众号图片转存到云存储并更新 Notion
- **存储**：微信云存储
- **同步目标**：Notion API

## 项目结构

```
clipto/
├── pages/
│   ├── index/      # 首页（设置 Token 和 Database ID）
│   ├── clip/       # 剪藏页（输入链接抓取文章）
│   └── history/    # 历史记录
├── images/icons/   # 图标资源
├── cloudfunctions/
│   ├── fetchArticle/  # 文章抓取云函数
│   └── uploadImages/  # 图片转存云函数
└── app.js
```

## 配置说明

### 0. 本地运行最小步骤（按顺序做，缺一步就会报错）

1. 复制 `config/env.example.js` → `config/env.js`，把 `cloudEnv` 改成你的云环境 ID（`app.js` 会直接 require 它，缺文件则编译失败）
2. 在云开发控制台**创建 `config` 和 `history` 两个集合**（集合不存在时保存配置和写历史都会失败）
3. 在微信开发者工具「设置 → 项目设置」勾选「不校验合法域名」，否则 `api.notion.com` 请求会被拦截（仓库里的两个 project 配置已设为 `urlCheck: false`）
4. 右键 `cloudfunctions/fetchArticle` →「上传并部署：云端安装依赖」，否则抓取正文会提示云函数未部署
5. **正式版必须**在小程序后台把 `https://api.notion.com` 加入 request 合法域名，并配置隐私保护指引；体验版可开调试模式绕过，正式版不行（详见 5.2）

### 1. Notion 设置

1. 创建 Notion Integration：[https://www.notion.so/my-integrations](https://www.notion.so/my-integrations)
2. 创建 Database，包含以下字段：
   - `Name`（标题类型）
   - `URL`（URL 类型，可选）
   - `Tags`（多选类型，可选）
   - `摘要`（文本类型，可选）
   - `Date`（日期类型，可选）
3. 分享 Database 给 Integration，获取 Database ID

### 2. 小程序配置

在设置页填入：
- **Notion Token**：`secret_` 或 `ntn_` 开头的 Integration Token
- **Database ID**：Notion Database URL 中的 32 位字符

### 3. 云开发配置

确保已开通云开发，并在微信开发者工具中「上传并部署：云端安装依赖」：
- `fetchArticle`（必需）

`uploadImages` 已停用，无需部署；若此前部署过，建议在云开发控制台下线以降低风险。

### 4. 云数据库权限

在云开发控制台，将 `config` 和 `history` 集合的权限设置为：
- 读：**仅创建者可读**
- 写：**仅创建者可写**

这样可以确保你的 Notion Token 不会被其他用户读取。

> 注意：当前 `config` 集合使用固定文档 ID `notion`，仅限单用户自用；多用户场景下会互相覆盖，需改为按 `_openid` 隔离。

### 5. 让 Clipto 出现在公众号文章「… → 用小程序打开」列表

`app.json` 已声明 `supportedMaterials`（`materialType: text/html`），对应场景值 **1173**；`app.js` 会从 `forwardMaterials[i].path`（webview 类型时该字段就是文章 URL）取出链接写入 `globalData.pendingUrl`，剪藏页 `onShow` 自动抓取。声明的 `path` 指向 `pages/clip/clip`。

代码只是第一步，入口真正出现还需满足微信的条件：

- 小程序**提审并发布上线**：微信会审核 `supportedMaterials` 是否合规，要求打开后对素材做实际处理（本项目会抓取正文并写入 Notion，符合）；只是借入口打开小程序、或处理过于简单会被拒
- 用户**曾经使用过**该小程序，列表才会有它（不是所有用户都能看到）
- 官方文档标注支持平台为 **Android**，iOS 上不保证有此入口
- **不需要**微信认证，**不需要**关联公众号，也**不需要**在文章里插小程序卡片

调试：体验版的 `supportedMaterials` 与正式版相互独立，入口列表会单独展示体验版小程序 —— 先用体验版打开一次，再进公众号文章点「…」查看；开发者工具可用「自定义编译模式 → 场景值 1173」调试启动流程。**注意：体验版验证成功只证明代码与接参链路正确，不等于正式版已生效。**

### 5.1 体验版能用、正式版不显示（最常见）

官方文档明确：「体验版小程序支持单独配置 `supportedMaterials`，和正式版的小程序配置相互独立，上述相应的入口小程序列表也会单独展示体验版小程序」。`supportedMaterials` 是随**代码包版本**走的，必须让含声明的代码成为线上版本。按顺序排查：

| # | 检查项 | 具体动作 |
|---|---|---|
| 1 | 线上正式版是否含该声明 | 重新在开发者工具「上传」→ 后台「提交审核」→ 审核通过后「提交发布」。此前发布的旧版本没有这个字段，入口永远不会出现 |
| 2 | 审核是否通过 | 「开发管理 → 审核版本」看结果；提审时会单独审核 `supportedMaterials` 是否合规，功能与素材无关或处理过简会被拒 |
| 3 | 是否全量发布 | 若选了「分阶段发布（灰度）」，只有部分用户拿到新版本；需把比例提升到 100% |
| 4 | 是否用过**正式版** | 使用记录按版本独立，用过体验版不算。发布后先从正式入口打开一次 Clipto，再进公众号文章点「…」 |
| 5 | 客户端缓存 | 杀掉微信进程重进，或在小程序「… → 设置 → 清除缓存」；入口列表有缓存 |
| 6 | 平台与版本 | 仅 Android；webview 类素材要求微信 7.0.22+ |

### 5.2 入口已出现，但正式版抓取/保存失败

体验版常开调试模式，会掩盖正式版的运行时校验：

| # | 检查项 | 具体动作 |
|---|---|---|
| 1 | request 合法域名 | 后台「开发管理 → 开发设置 → 服务器域名」把 `https://api.notion.com` 加入 request 合法域名。`urlCheck: false` 只是开发者工具开关，对正式版**无效** |
| 2 | 隐私保护指引 | `app.json` 开了 `__usePrivacyCheck__: true`，且用到 `wx.getClipboardData` / `wx.setClipboardData`，必须在后台配置《小程序用户隐私保护指引》并声明对应信息类型，否则接口直接 fail |
| 3 | 云函数与集合 | `fetchArticle` 需部署到正式云环境；`config`、`history` 集合需在正式环境创建 |
| 4 | 云环境 ID | `config/env.js` 的 `cloudEnv` 必须是正式环境的 ID |

## 使用流程

1. 打开小程序，进入「设置」页面配置 Notion
2. 在公众号文章点「… → 用小程序打开」选择 Clipto（需已发布上线，见第 5 节）；或点「… → 复制链接」后回到「剪藏」页点「粘贴」自动填入并抓取（也可手动粘贴后点「抓取正文」）
3. 预览内容后点击保存
4. 文章自动同步到 Notion，历史记录可在「历史」页面查看；点记录标题可直接打开公众号原文（需基础库 3.4.8+）

> 公众号文章「… → 用小程序打开」走 `supportedMaterials` 机制，配置方式见上方第 5 节。此外也可在文章中插入小程序卡片（path 带 `url` 参数）或另建服务号接收链接消息，这两条路的启动参数解析同样已支持。

## 开发说明

### 云函数依赖

```bash
cd clipto/cloudfunctions/fetchArticle
npm install
```

依赖：`axios`、`jsdom`

### 本地开发

1. 克隆项目
2. 使用微信开发者工具导入 `clipto` 文件夹
3. 开通云开发环境
4. 部署云函数
5. 修改 `project.config.json` 中的 appid 为你的小程序 appid
