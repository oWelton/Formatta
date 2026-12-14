export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}

/**
 * Comprime uma imagem selecionada da galeria/câmera usando HTML5 Canvas:
 * - Redimensiona mantendo proporção para no máximo 1000px de largura
 * - Exporta como JPEG qualidade 0.8 (leve para IndexedDB e pdfmake)
 */
export function compressImageFile(
  file: File,
  maxWidth = 1000,
  quality = 0.8,
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));

    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));

      img.onload = () => {
        let targetWidth = img.naturalWidth || img.width;
        let targetHeight = img.naturalHeight || img.height;

        if (targetWidth > maxWidth) {
          const ratio = maxWidth / targetWidth;
          targetWidth = maxWidth;
          targetHeight = Math.round(targetHeight * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas indisponível neste navegador.'));
          return;
        }

        // Fundo branco para evitar fundo preto ao converter PNG transparente em JPEG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const sizeKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));

        resolve({
          dataUrl,
          width: targetWidth,
          height: targetHeight,
          sizeKb,
        });
      };

      img.src = String(reader.result);
    };

    reader.readAsDataURL(file);
  });
}
