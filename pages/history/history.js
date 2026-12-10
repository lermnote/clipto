// pages/history/history.js
const db = wx.cloud.database()

/** 格式化日期：将 Date 对象或时间戳转为 YYYY-MM-DD HH:mm */
function formatDate(val) {
  if (!val) return ''
  const d = val instanceof Date ? val : new Date(val)
  if (isNaN(d.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

Page({
  data: {
    list: [],
    loading: true
  },

  async onShow() {
    this.setData({ loading: true })
    try {
      const res = await db.collection('history')
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get()
      const list = res.data.map(item => ({
        ...item,
        createdAt: formatDate(item.createdAt)
      }))
      this.setData({ list, loading: false })
    } catch (e) {
      this.setData({ loading: false })
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  openArticle(e) {
    const { url } = e.currentTarget.dataset
    if (!url) return
    // 基础库 3.4.8+ 支持小程序内直接打开任意公众号文章（必须由点击行为触发）
    const fallback = () => {
      wx.setClipboardData({ data: url })
      wx.showToast({ title: '链接已复制，请在微信中打开', icon: 'none' })
    }
    if (!wx.openOfficialAccountArticle) return fallback()
    wx.openOfficialAccountArticle({ url, fail: fallback })
  },

  openNotion(e) {
    const { pageId } = e.currentTarget.dataset
    wx.setClipboardData({
      data: `https://notion.so/${pageId.replace(/-/g, '')}`,
      success: () => wx.showToast({ title: '链接已复制', icon: 'none' })
    })
  },

  deleteItem(e) {
    const { id } = e.currentTarget.dataset
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复',
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (!res.confirm) return
        try {
          await db.collection('history').doc(id).remove()
          this.setData({
            list: this.data.list.filter(item => item._id !== id)
          })
          wx.showToast({ title: '已删除', icon: 'success' })
        } catch (e) {
          wx.showToast({ title: '删除失败', icon: 'none' })
        }
      }
    })
  }
})