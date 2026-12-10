// app.js
const localConfig = require('./config/env.js')

// 公众号文章链接（supportedMaterials / URL Link / 小程序卡片都可能带进来）
const ARTICLE_URL_RE = /^https?:\/\/(?:mp\.)?weixin\.qq\.com\//

// 场景值 1173：forwardMaterials[i].path 对 webview 来说就是文章 URL
function pickArticleUrl(opts) {
  const list = opts && opts.forwardMaterials
  if (!Array.isArray(list)) return null
  const hit = list.find(m => m && typeof m.path === 'string' && ARTICLE_URL_RE.test(m.path))
  return hit ? hit.path : null
}

App({
  globalData: {
    pendingUrl: null
  },
  onLaunch: function () {
    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        env: localConfig.cloudEnv,
        traceUser: true
      })
    }
    // 冷启动：公众号文章「… → 用小程序打开」
    const materialUrl = pickArticleUrl(wx.getLaunchOptionsSync())
    if (materialUrl) this.globalData.pendingUrl = materialUrl
  },
  onShow(options) {
    // 从后台切回前台时，启动参数里也可能带着 forwardMaterials
    const materialUrl = pickArticleUrl(options)
    if (materialUrl) this.globalData.pendingUrl = materialUrl

    // 其他来源：小程序卡片 / URL Link 的 query、其他小程序的 extraData
    const url = options?.query?.url || options?.referrerInfo?.extraData?.url
    if (!url) return
    try {
      this.globalData.pendingUrl = decodeURIComponent(url)
    } catch (e) {
      this.globalData.pendingUrl = url
    }
  },
});
