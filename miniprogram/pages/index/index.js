/**
 * pages/index/index.js - 首页
 * 从手机相册批量导入照片 + 选择展示方式
 */
const app = getApp();

Page({
  data: {
    imageCount: 0,
    hasImages: false,
    displayMode: 'normal',   // 'normal' | 'mosaic' | 'scratch'
    isContinuousMode: false
  },

  onLoad() {
    // 恢复上次选的模式
    const savedMode = wx.getStorageSync('displayMode');
    if (savedMode) {
      this.setData({ displayMode: savedMode });
      app.globalData.displayMode = savedMode;
    }
  },

  onShow() {
    const count = app.getImageCount();
    this.setData({
      imageCount: count,
      hasImages: count > 0
    });
  },

  /** 设置展示模式 */
  onSetMode(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({ displayMode: mode });
    app.globalData.displayMode = mode;
    wx.setStorageSync('displayMode', mode);
  },

  /** 从相册导入照片 */
  onImport() {
    if (app.getImageCount() >= 50) {
      wx.showModal({
        title: '已达上限',
        content: '本地存储已满（50张），请先清理部分照片后再导入。',
        showCancel: false
      });
      return;
    }
    this._startBatch();
  },

  _startBatch() {
    const remaining = 50 - app.getImageCount();

    this.setData({ isContinuousMode: true });

    wx.chooseImage({
      count: remaining,           // 一次选完剩余容量（最多 50 张）
      sizeType: ['original'],
      sourceType: ['album'],
      success: (res) => {
        if (!res.tempFiles || res.tempFiles.length === 0) return;

        const newItems = [];
        let savedCount = 0;
        const total = res.tempFiles.length;
        const timestamp = Date.now();

        wx.showLoading({ title: `载入中 0/${total}` });

        res.tempFiles.forEach((file, index) => {
          wx.saveFile({
            tempFilePath: file.path,
            success: (saveRes) => {
              newItems.push({
                id: `${timestamp}_${index}_${Math.random().toString(36).slice(2, 8)}`,
                savedPath: saveRes.savedFilePath,
                fileName: `回忆_${index}.jpg`,
                createTime: file.time || timestamp
              });
              savedCount++;
              wx.showLoading({ title: `载入中 ${savedCount}/${total}` });
              if (savedCount === total) this._onDone(newItems);
            },
            fail: (err) => {
              savedCount++;
              console.error('[import] saveFile fail:', err);
              if (savedCount === total) this._onDone(newItems);
            }
          });
        });
      },
      fail: () => {
        this.setData({ isContinuousMode: false });
      }
    });
  },

  _onDone(newItems) {
    wx.hideLoading();
    this.setData({ isContinuousMode: false });

    if (newItems.length === 0) {
      wx.showToast({ title: '载入失败', icon: 'none' });
      return;
    }

    app.appendImages(newItems);
    const currentCount = app.getImageCount();
    const full = currentCount >= 50;

    wx.showModal({
      title: full ? '相册已满 🎉' : '导入完成 ✨',
      content: full
        ? '已载入 50 张照片，可以开始回忆之旅了！'
        : `已载入 ${currentCount} 张照片，共可存放 50 张。`,
      confirmText: '去看回忆',
      cancelText: full ? false : '继续添加',
      success: (res) => {
        if (res.confirm) {
          wx.navigateTo({ url: '/pages/swipe/swipe' });
        } else if (!full) {
          this._startBatch();
        }
      }
    });

    this.setData({
      imageCount: currentCount,
      hasImages: true
    });
  },

  /** 开始随机回忆 */
  onStart() {
    const count = app.getImageCount();
    if (count === 0) {
      wx.showToast({ title: '请先载入照片', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/swipe/swipe' });
  },

  /** 清空缓存 */
  onClear() {
    wx.showModal({
      title: '清空缓存',
      content: '确定要删除所有已载入的照片吗？此操作不可恢复。',
      success: (res) => {
        if (res.confirm) {
          app.clearAllImages();
          this.setData({ imageCount: 0, hasImages: false });
          wx.showToast({ title: '已清空', icon: 'success' });
        }
      }
    });
  }
});
