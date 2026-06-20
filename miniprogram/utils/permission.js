/**
 * utils/permission.js - 权限请求封装
 * 处理相册写入权限的检测、申请、拒绝后引导
 */

/**
 * 请求相册写入权限（完整流程）
 * @returns {Promise<boolean>} 是否获得授权
 */
function requestAlbumPermission() {
  return new Promise((resolve) => {
    wx.getSetting({
      success: (res) => {
        const auth = res.authSetting['scope.writePhotosAlbum'];

        if (auth === true) {
          resolve(true);
        } else if (auth === false) {
          wx.showModal({
            title: '需要相册权限',
            content: '保存照片到手机相册需要您开启权限。是否前往设置开启？',
            success: (r) => {
              if (r.confirm) {
                wx.openSetting({
                  success: (s) => {
                    resolve(s.authSetting['scope.writePhotosAlbum'] === true);
                  },
                  fail: () => resolve(false)
                });
              } else {
                resolve(false);
              }
            }
          });
        } else {
          wx.authorize({
            scope: 'scope.writePhotosAlbum',
            success: () => resolve(true),
            fail: () => {
              wx.showModal({
                title: '授权失败',
                content: '保存照片需要相册权限，可在右上角「设置」中手动开启。',
                showCancel: false
              });
              resolve(false);
            }
          });
        }
      },
      fail: () => resolve(false)
    });
  });
}

module.exports = {
  requestAlbumPermission
};
