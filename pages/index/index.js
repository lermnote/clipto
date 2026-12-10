const db = wx.cloud.database()

Page({
  data: {
    token: '',
    databaseId: '',
    saved: false
  },

  onLoad() {
    db.collection('config').doc('notion').get()
      .then(res => {
        this.setData({
          token: res.data.token,
          databaseId: res.data.databaseId,
          saved: true
        })
      })
      .catch(e => console.warn('[index] 读取配置失败（config 集合可能未创建）', e))
  },

  onDbInput(e) {
    this.setData({
      databaseId: e.detail.value
    })
  },

  onTokenInput(e) {
    this.setData({
      token: e.detail.value
    })
  },
  async saveToken() {
    const {
      token,
      databaseId
    } = this.data
    // 同时兼容新格式 ntn_ 和旧格式 secret_
    if (!token.startsWith('ntn_') && !token.startsWith('secret_')) {
      wx.showToast({
        title: 'Token 格式有误',
        icon: 'error'
      })
      return
    }
    if (!databaseId || databaseId.length < 32) {
      wx.showToast({
        title: '请填写 Database ID',
        icon: 'error'
      })
      return
    }
    try {
      await db.collection('config').doc('notion').set({
        data: {
          token,
          databaseId
        }
      })
      wx.showToast({
        title: '保存成功'
      })
      this.setData({
        saved: true
      })
    } catch (e) {
      console.error('[saveToken]', e)
      wx.showToast({
        title: '保存失败：检查 config 集合',
        icon: 'none',
        duration: 3000
      })
    }
  },

  resetConfig() {
    wx.showModal({
      title: '确认重置',
      content: '确定要清除所有配置吗？',
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (!res.confirm) return
        try {
          await db.collection('config').doc('notion').remove()
        } catch (e) {
          console.warn('[resetConfig] 记录不存在或删除失败', e)
        }
        this.setData({
          token: '',
          databaseId: '',
          saved: false
        })
        wx.showToast({ title: '已重置', icon: 'none' })
      }
    })
  },
})