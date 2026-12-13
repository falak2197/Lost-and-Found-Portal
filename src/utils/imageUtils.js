/**
 * Reads an uploaded image file asynchronously using FileReader and an HTML5 canvas
 * to compress and resize it before uploading them to private storage.
 *
 * @param {File} file
 * @param {number} [maxWidth=600]
 * @param {number} [maxHeight=600]
 * @param {number} [quality=0.82]
 * @returns {Promise<string>} Resolves with base64 DataURL, or "" if no file
 */
export function processImageFile(file, maxWidth = 600, maxHeight = 600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }

    if (!file.type || file.type.indexOf("image/") !== 0) {
      reject(new Error("Please upload a valid image file (JPG, PNG, GIF, WEBP)."));
      return;
    }

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      reject(
        new Error(
          `Selected image is too large (${Math.round(file.size / 1024 / 1024)}MB). Max limit is 10MB.`
        )
      );
      return;
    }

    const reader = new FileReader();

    reader.onload = (event) => {
      const rawDataUrl = event.target.result;
      const img = new Image();

      img.onload = () => {
        const maxW = maxWidth || 600;
        const maxH = maxHeight || 600;
        let w = img.width;
        let h = img.height;

        if (w > maxW || h > maxH) {
          if (w / maxW > h / maxH) {
            h = Math.round((h * maxW) / w);
            w = maxW;
          } else {
            w = Math.round((w * maxH) / h);
            h = maxH;
          }
        }

        try {
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);

          const compressedUrl = canvas.toDataURL("image/jpeg", quality || 0.82);
          resolve(compressedUrl);
        } catch {
          reject(new Error("Unable to process this image. Please try another file."));
        }
      };

      img.onerror = () => {
        reject(new Error("Unable to decode the image file. It may be corrupt."));
      };

      img.src = rawDataUrl;
    };

    reader.onerror = () => {
      reject(new Error("Failed to read the file from disk."));
    };

    reader.readAsDataURL(file);
  });
}
