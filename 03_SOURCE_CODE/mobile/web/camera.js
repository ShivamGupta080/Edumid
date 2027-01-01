// EdumID web camera capture for the face-attendance screens.
// Browsers only expose navigator.mediaDevices (getUserMedia) in a secure
// context (https:// or http://localhost). On plain http://<lan-ip> this is
// undefined and the Dart side falls back to the image-picker file dialog.
(function () {
  window.edumidCameraAvailable = function () {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  };

  // Opens a fullscreen live camera preview with Capture / Cancel buttons.
  // Resolves with a data:image/jpeg;base64,... string, or null when cancelled.
  window.edumidCapturePhoto = function (opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      if (!window.edumidCameraAvailable()) {
        reject(new Error('Camera needs HTTPS (secure context).'));
        return;
      }
      var overlay = document.createElement('div');
      overlay.id = 'edumid-cam-overlay';
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:99999;background:#000;display:flex;' +
        'flex-direction:column;align-items:center;justify-content:center;';

      var video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.style.cssText =
        'width:100%;max-height:78vh;object-fit:contain;background:#000;';

      var bar = document.createElement('div');
      bar.style.cssText = 'display:flex;gap:12px;padding:14px;';

      var cap = document.createElement('button');
      cap.textContent = 'Capture';
      cap.style.cssText =
        'padding:12px 28px;border-radius:999px;border:0;background:#2A0F8F;' +
        'color:#fff;font-size:16px;font-weight:700;';

      var cancel = document.createElement('button');
      cancel.textContent = 'Cancel';
      cancel.style.cssText =
        'padding:12px 28px;border-radius:999px;border:1px solid #fff;' +
        'background:transparent;color:#fff;font-size:16px;';

      bar.appendChild(cap);
      bar.appendChild(cancel);
      overlay.appendChild(video);
      overlay.appendChild(bar);
      document.body.appendChild(overlay);

      var stream = null;
      function cleanup() {
        if (stream) {
          stream.getTracks().forEach(function (t) {
            t.stop();
          });
        }
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }

      var constraints = {
        video: {
          facingMode: opts.facing || 'environment',
          width: { ideal: opts.width || 1280 },
          height: { ideal: opts.height || 960 },
        },
        audio: false,
      };

      navigator.mediaDevices
        .getUserMedia(constraints)
        .then(function (s) {
          stream = s;
          video.srcObject = s;
          video.play().catch(function () {});
        })
        .catch(function (e) {
          cleanup();
          reject(e);
        });

      cap.onclick = function () {
        try {
          var w = video.videoWidth || 1280;
          var h = video.videoHeight || 720;
          var maxW = opts.maxWidth || 1080;
          if (w > maxW) {
            h = Math.round((h * maxW) / w);
            w = maxW;
          }
          var c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d').drawImage(video, 0, 0, w, h);
          var data = c.toDataURL('image/jpeg', (opts.quality || 80) / 100);
          cleanup();
          resolve(data);
        } catch (err) {
          cleanup();
          reject(err);
        }
      };

      cancel.onclick = function () {
        cleanup();
        resolve(null);
      };
    });
  };
})();
