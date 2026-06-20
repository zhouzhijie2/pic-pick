/**
 * utils/storage.js - 本地缓存管理工具
 * 职责：图片列表持久化、FIFO 淘汰、清空
 */

const STORAGE_KEY = 'picpick_imageList';
const MAX_IMAGES = 50;

/**
 * 从 localStorage 读取图片列表
 * @returns {Array<{id: string, savedPath: string, fileName: string, createTime: number}>}
 */
function getImageList() {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    }
  } catch (e) {
    console.warn('[storage] getImageList error:', e);
  }
  return [];
}

/**
 * 持久化图片列表（写入前执行 FIFO 淘汰）
 * @param {Array} list - 图片列表
 */
function setImageList(list) {
  try {
    // 深拷贝，避免外部篡改
    const clone = [...list];
    // FIFO 淘汰：超出上限则移除最早导入的，并删除对应缓存文件
    while (clone.length > MAX_IMAGES) {
      const removed = clone.shift();
      if (removed && removed.savedPath) {
        wx.removeSavedFile({ filePath: removed.savedPath, fail: () => {} });
      }
    }
    wx.setStorageSync(STORAGE_KEY, JSON.stringify(clone));
  } catch (e) {
    console.warn('[storage] setImageList error:', e);
  }
}

/**
 * 清空全部缓存（所有文件 + 存储键）
 */
function clearAll() {
  try {
    const list = getImageList();
    list.forEach(item => {
      if (item && item.savedPath) {
        wx.removeSavedFile({ filePath: item.savedPath, fail: () => {} });
      }
    });
    wx.removeStorageSync(STORAGE_KEY);
  } catch (e) {
    console.warn('[storage] clearAll error:', e);
  }
}

module.exports = {
  getImageList,
  setImageList,
  clearAll,
  MAX_IMAGES
};
