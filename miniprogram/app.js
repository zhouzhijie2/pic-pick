/**
 * app.js - 全局入口
 * 管理全局数据 imageList 和通用工具方法
 */
const storage = require('./utils/storage');
const permission = require('./utils/permission');

App({
  globalData: {
    imageList: [],        // 图片队列：{ id, savedPath, fileName, createTime }[]
    currentIndex: 0,      // 当前浏览下标
    displayMode: 'normal' // 展示模式: 'normal' | 'mosaic' | 'scratch'
  },

  onLaunch() {
    const savedList = storage.getImageList();
    if (savedList && savedList.length > 0) {
      this.globalData.imageList = savedList;
    }

    this._checkPrivacyAgreement();
    this._checkBaseLibVersion();
  },

  syncImageList() {
    storage.setImageList(this.globalData.imageList);
  },

  appendImages(items) {
    const list = this.globalData.imageList;
    const arr = Array.isArray(items) ? items : [items];
    arr.forEach(item => {
      list.push(item);
      if (list.length > storage.MAX_IMAGES) {
        const removed = list.shift();
        wx.removeSavedFile({ filePath: removed.savedPath, fail: () => {} });
      }
    });
    this.syncImageList();
  },

  removeImageAt(index) {
    const list = this.globalData.imageList;
    if (index < 0 || index >= list.length) return false;
    const removed = list.splice(index, 1)[0];
    wx.removeSavedFile({ filePath: removed.savedPath, fail: () => {} });
    this.syncImageList();
    return true;
  },

  clearAllImages() {
    const list = this.globalData.imageList;
    list.forEach(item => {
      wx.removeSavedFile({ filePath: item.savedPath, fail: () => {} });
    });
    this.globalData.imageList = [];
    this.globalData.currentIndex = 0;
    storage.clearAll();
  },

  getImageCount() {
    return this.globalData.imageList.length;
  },

  // ===== 内部方法 =====

  _checkPrivacyAgreement() {
    try {
      const hasPrivacy = wx.getStorageSync('privacyAccepted');
      if (!hasPrivacy) {
        wx.showModal({
          title: '隐私说明',
          content: '本工具仅读取您手动从相册选择的照片，所有照片仅在本地处理，不会上传至任何服务器。',
          success: (res) => {
            if (res.confirm) {
              wx.setStorageSync('privacyAccepted', 'true');
            }
          }
        });
      }
    } catch (e) {}
  },

  _checkBaseLibVersion() {
    const info = wx.getAppBaseInfo();
    const SDKVersion = info.SDKVersion || '2.0.0';
    const parts = SDKVersion.split('.').map(Number);
    if (parts[0] < 2 || (parts[0] === 2 && parts[1] < 14) || (parts[0] === 2 && parts[1] === 14 && parts[2] < 3)) {
      console.warn('[PicPick] 基础库版本过低，chooseImage 可能不可用', SDKVersion);
    }
  }
});
