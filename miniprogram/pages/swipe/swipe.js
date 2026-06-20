/**
 * pages/swipe/swipe.js - 回忆发现页
 * 三种展示方式：直接展示 / 马赛克渐清 / 刮刮乐
 */
const app = getApp();
const permission = require('../../utils/permission');

Page({
  data: {
    // 图片数据
    currentSrc: '',
    totalCount: 0,
    hasImages: false,
    photoDate: '',

    // 展示模式
    displayMode: 'normal',  // normal | mosaic | scratch

    // 马赛克模式
    blurRadius: 20,

    // 刮刮乐模式
    scratchRevealed: false,
    scratchProgress: 0,

    // UI 状态
    imageLoaded: false,
    imageError: false,
    isFullScreen: false,
  },

  // ===== 生命周期 =====

  onLoad() {
    const list = app.globalData.imageList;
    if (!list || list.length === 0) {
      wx.showModal({
        title: '暂无照片',
        content: '请先载入照片',
        showCancel: false,
        success: () => wx.navigateBack()
      });
      return;
    }

    this.setData({
      totalCount: list.length,
      hasImages: true,
      displayMode: app.globalData.displayMode || 'normal'
    });

    this._pickRandomImage();
  },

  onUnload() {
    // 清理 canvas 引用
    this._scratchCtx = null;
  },

  // ===== 加载随机图片 =====

  _pickRandomImage() {
    const list = app.globalData.imageList;
    if (!list || list.length === 0) return;

    let idx;
    do {
      idx = Math.floor(Math.random() * list.length);
    } while (idx === app.globalData.currentIndex && list.length > 1);

    app.globalData.currentIndex = idx;
    const item = list[idx];

    // 格式化日期
    let dateStr = '';
    if (item.createTime) {
      const d = new Date(item.createTime);
      dateStr = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    }

    this.setData({
      currentIndex: idx,
      currentSrc: item.savedPath || '',
      photoDate: dateStr,
      imageLoaded: false,
      imageError: false,
      // 重置模式状态
      blurRadius: 20,
      scratchRevealed: false,
      scratchProgress: 0,
      isFullScreen: false
    });

    // 初始化刮刮乐涂层（等图片加载完成后再画）
    if (this.data.displayMode === 'scratch') {
      setTimeout(() => this._initScratchCanvas(), 300);
    }
  },

  // ===== 图片事件 =====

  onImageLoad() {
    this.setData({ imageLoaded: true, imageError: false });
    if (this.data.displayMode === 'scratch') {
      this._initScratchCanvas();
    }
  },

  onImageError() {
    this.setData({ imageLoaded: false, imageError: true });
    wx.showToast({ title: '图片加载失败', icon: 'none' });
  },

  // ===== 触摸事件（马赛克模式） =====

  _touchStartY: 0,

  onTouchStart(e) {
    if (this.data.displayMode !== 'mosaic') return;
    this._touchStartY = e.touches[0].clientY;
  },

  onTouchEnd(e) {
    if (this.data.displayMode !== 'mosaic') return;

    const dy = e.changedTouches[0].clientY - this._touchStartY;
    const currentBlur = this.data.blurRadius;

    // 上滑减小模糊，下滑增加模糊
    let newBlur;
    if (dy < -30) {
      newBlur = Math.max(0, currentBlur - 5);
    } else if (dy > 30) {
      newBlur = Math.min(20, currentBlur + 5);
    } else {
      return; // 轻微移动忽略
    }

    this.setData({ blurRadius: newBlur });

    if (newBlur === 0 && currentBlur > 0) {
      wx.showToast({ title: '✨ 回忆浮现', icon: 'none' });
    }
  },

  // ===== 刮刮乐 =====

  _scratchCtx: null,
  _canvasReady: false,
  _scratchCount: 0,

  _initScratchCanvas() {
    if (this._scratchCtx) return;

    const query = wx.createSelectorQuery();
    query.select('#scratchCanvas')
      .fields({ node: true, size: true, rect: true })
      .exec((res) => {
        if (!res || !res[0]) return;
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');

        // 记录 canvas 在页面中的偏移，用于坐标转换
        this._canvasOffsetX = res[0].left || 0;
        this._canvasOffsetY = res[0].top || 0;
        this._canvasWidth = res[0].width;
        this._canvasHeight = res[0].height;

        // 设置 canvas 尺寸（物理像素）
        const dpr = wx.getSystemInfoSync().pixelRatio;
        canvas.width = res[0].width * dpr;
        canvas.height = res[0].height * dpr;
        ctx.scale(dpr, dpr);

        // 绘制涂层 - 金色渐变
        const gradient = ctx.createLinearGradient(0, 0, res[0].width, res[0].height);
        gradient.addColorStop(0, '#e8c37d');
        gradient.addColorStop(0.5, '#f0d9a0');
        gradient.addColorStop(1, '#d4a857');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, res[0].width, res[0].height);

        // 提示文字
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.font = '28px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👆 刮开看看', res[0].width / 2, res[0].height / 2);

        this._scratchCtx = ctx;
        this._canvasReady = true;
        this._scratchCount = 0;
        this._canvasWidth = res[0].width;
        this._canvasHeight = res[0].height;
      });
  },

  onScratchStart(e) {
    if (!this._canvasReady || this.data.scratchRevealed) return;
    const pos = this._getCanvasPos(e);
    this._lastPos = pos;
  },

  onScratchMove(e) {
    if (!this._canvasReady || this.data.scratchRevealed) return;
    const pos = this._getCanvasPos(e);
    if (!pos) return;

    const ctx = this._scratchCtx;
    const last = this._lastPos;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 40;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';

    this._lastPos = pos;
    this._scratchCount++;

    // 更新进度
    const progress = Math.min(100, Math.floor(this._scratchCount / 50 * 100));
    this.setData({ scratchProgress: progress });

    // 刮得差不多了自动揭晓
    if (this._scratchCount >= 50) {
      this._autoReveal();
    }
  },

  onScratchEnd() {
    // 不做特殊处理
  },

  /** 点击涂层快速揭晓 */
  onScratchTap() {
    if (this.data.scratchRevealed) return;
    this._autoReveal();
  },

  _autoReveal() {
    if (this.data.scratchRevealed) return;
    this.setData({ scratchRevealed: true, scratchProgress: 100 });
    this._scratchCtx = null;
    this._canvasReady = false;
    wx.showToast({ title: '🎉 揭晓！', icon: 'none' });
  },

  /** 将触摸坐标转换为 canvas 坐标 */
  _getCanvasPos(e) {
    const touch = e.touches[0];
    if (!this._canvasWidth || !this._canvasHeight) return null;

    // 获取 canvas 在页面中的位置
    // 简化处理：使用 touch 的 clientX/clientY 并尝试映射
    // 在微信小程序中，更可靠的方式是通过 SelectorQuery 获取边界
    return {
      x: touch.clientX - this._canvasOffsetX || 0,
      y: touch.clientY - this._canvasOffsetY || 0
    };
  },

  // ===== 通用操作 =====

  /** 点击 → 下一张随机照片 */
  onTapImage() {
    if (this.data.displayMode === 'scratch' && !this.data.scratchRevealed) {
      // 刮刮乐模式下，点击是揭晓
      this._autoReveal();
      return;
    }

    if (this.data.displayMode === 'normal') {
      // 直接展示模式：点击直接切换
      this._switchNext();
    } else if (this.data.displayMode === 'mosaic') {
      // 马赛克模式：点击一次清除一段模糊
      const newBlur = Math.max(0, this.data.blurRadius - 4);
      this.setData({ blurRadius: newBlur });
      if (newBlur === 0) {
        wx.showToast({ title: '✨ 回忆浮现', icon: 'none' });
      }
    }
  },

  /** 长按 / 上滑 → 去下一张 */
  onNext() {
    this._switchNext();
  },

  _switchNext() {
    this._scratchCtx = null;
    this._canvasReady = false;
    this._pickRandomImage();
  },

  /** 下滑 → 保存到相册 */
  onSave() {
    const src = this.data.currentSrc;
    if (!src) return;

    permission.requestAlbumPermission().then((granted) => {
      if (!granted) return;
      wx.saveImageToPhotosAlbum({
        filePath: src,
        success: () => wx.showToast({ title: '已保存到相册 💾', icon: 'success' }),
        fail: (err) => wx.showToast({ title: '保存失败', icon: 'none' })
      });
    });
  },

  /** 返回首页 */
  onBack() {
    wx.navigateBack();
  },

  /** 全屏切换 */
  onToggleFullscreen() {
    if (this.data.displayMode === 'scratch' && !this.data.scratchRevealed) return;
    this.setData({ isFullScreen: !this.data.isFullScreen });
  }
});
