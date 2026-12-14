import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useEffect, useRef, useState } from 'react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasPreviewProps {
  pdfBlob: Blob | null;
  generating: boolean;
  error: string | null;
  onRetry: () => void;
}

export function PdfCanvasPreview({
  pdfBlob,
  generating,
  error,
  onRetry,
}: PdfCanvasPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [rendering, setRendering] = useState(false);

  // Carrega o documento PDF gerado no pdfjs-dist
  useEffect(() => {
    if (!pdfBlob) {
      setPdfDoc(null);
      setNumPages(0);
      return;
    }

    let cancelled = false;
    let loadedTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    pdfBlob.arrayBuffer().then((buffer) => {
      if (cancelled) return;
      loadedTask = pdfjsLib.getDocument({ data: buffer });
      loadedTask.promise
        .then((doc) => {
          if (cancelled) return;
          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setCurrentPage((prev) => Math.min(Math.max(1, prev), doc.numPages));
        })
        .catch(() => {
          // Ignorar erro caso o efeito tenha sido cancelado
        });
    });

    return () => {
      cancelled = true;
      if (loadedTask) {
        loadedTask.destroy();
      }
    };
  }, [pdfBlob]);

  // Renderiza a página atual no <canvas> com alta nitidez
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || currentPage < 1) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    setRendering(true);

    pdfDoc
      .getPage(currentPage)
      .then((page) => {
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        // Ajusta largura base para caber confortavelmente na tela mobile (~330px) * zoom
        const unscaledViewport = page.getViewport({ scale: 1 });
        const containerWidth = Math.min(
          window.innerWidth - 108,
          400,
        );
        const baseScale = Math.max(0.45, containerWidth / unscaledViewport.width);
        const visualScale = baseScale * zoom;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: visualScale * dpr });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        renderTask = page.render({
          canvasContext: context,
          canvas,
          viewport,
        });

        return renderTask.promise;
      })
      .catch(() => {
        // Ignorar cancelamento de renderização
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, currentPage, zoom]);

  function getTouchDistance(touches: React.TouchList): number {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(e.touches);
      pinchStartZoomRef.current = zoom;
    }
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const currentDist = getTouchDistance(e.touches);
      const ratio = currentDist / pinchStartDistRef.current;
      const nextZoom = Math.min(
        2.25,
        Math.max(0.75, Math.round(pinchStartZoomRef.current * ratio * 20) / 20),
      );
      setZoom(nextZoom);
    }
  }

  function handleTouchEnd() {
    pinchStartDistRef.current = null;
  }

  return (
    <div className="card-surface rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#1F2937]">
            Prévia Real do PDF
          </h3>
          <p className="text-xs text-[#6B7280]">
            Confira Capa, Sumário e numeração antes de baixar
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#FDF2F8] p-1">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))
            }
            disabled={zoom <= 0.75}
            aria-label="Diminuir zoom"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#BE185D] transition hover:bg-white disabled:opacity-35"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[44px] text-center text-xs font-bold text-[#9D174D]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(2.25, Math.round((z + 0.25) * 100) / 100))
            }
            disabled={zoom >= 2.25}
            aria-label="Aumentar zoom"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#BE185D] transition hover:bg-white disabled:opacity-35"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Área do Canvas Paginado */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex min-h-[340px] max-h-[520px] items-start justify-center overflow-auto rounded-2xl border border-[#FCE7F3] bg-[#F3E8EE]/50 p-3"
      >
        {(generating || rendering) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#FFF9FB]/75 backdrop-blur-[1px]">
            <Loader2 className="h-6 w-6 animate-spin text-[#EC4899]" />
            <span className="text-xs font-semibold text-[#9D174D]">
              {generating ? 'Gerando prévia ABNT...' : 'Renderizando página...'}
            </span>
          </div>
        )}

        {error ? (
          <div className="my-auto space-y-3 p-4 text-center">
            <p className="text-sm font-medium text-red-700">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="btn-soft inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Tentar novamente</span>
            </button>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="mx-auto rounded-lg bg-white shadow-md"
          />
        )}
      </div>

      {/* Paginação */}
      {numPages > 0 && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            id="btn-prev-pdf-page"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="btn-soft flex min-h-[44px] items-center gap-1 rounded-xl px-3.5 text-xs font-bold disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Anterior</span>
          </button>

          <span className="text-xs font-bold text-[#1F2937]">
            Página {currentPage} de {numPages}
          </span>

          <button
            type="button"
            id="btn-next-pdf-page"
            onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
            disabled={currentPage >= numPages}
            className="btn-soft flex min-h-[44px] items-center gap-1 rounded-xl px-3.5 text-xs font-bold disabled:opacity-40"
          >
            <span>Próxima</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
