"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  LayoutGrid,
  Layers,
  Plus,
  Send,
  StickyNote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAutosave } from "@/hooks/useAutosave";
import { Tooltip } from "@/components/ui/Primitives";
import { ShareDialog } from "@/components/workspace/docs/ShareDialog";
import {
  STAGE_H,
  STAGE_W,
  createSlideFromLayout,
  getSlideTheme,
} from "@/components/workspace/slides/slideThemes";
import {
  SlidesChrome,
  SlidesThemesDrawer,
} from "@/components/workspace/slides/SlidesChrome";
import { SlidesMotionPanel } from "@/components/workspace/slides/SlidesMotionPanel";
import {
  AnimatedSlideCanvas,
  SlideElementContent,
  SlidesPresenter,
  StaticSlideCanvas,
  ThemeDecorationLayer,
  buildAnimationSteps,
  getSlideTransitionMotion,
} from "@/components/workspace/slides/SlidesPresenter";
import {
  SlideComment,
  SlideDeckRecord,
  SlideElement,
  SlideElementStyle,
  SlideLayoutKind,
  SlideObjectAnimation,
  SlidePage,
} from "@/types/workspace";

interface SlidesEditorProps {
  deck: SlideDeckRecord;
  onUpdated: (updated: SlideDeckRecord) => void;
  onBack: () => void;
}

export function SlidesEditor({ deck, onUpdated, onBack }: SlidesEditorProps) {
  const [title, setTitle] = useState(deck.title);
  const [starred, setStarred] = useState(deck.starred);
  const [themeId, setThemeId] = useState(deck.themeId || "simple-light");
  const [slides, setSlides] = useState<SlidePage[]>(() =>
    deck.slides && deck.slides.length > 0
      ? deck.slides
      : [createSlideFromLayout("title", deck.themeId || "simple-light")]
  );
  const [comments, setComments] = useState<SlideComment[]>(deck.comments ?? []);

  const [activeSlideId, setActiveSlideId] = useState<string>(
    () => deck.slides?.[0]?.id ?? ""
  );
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [editingElId, setEditingElId] = useState<string | null>(null);
  const [paintStyle, setPaintStyle] = useState<SlideElementStyle | null>(null);

  // Undo / Redo stacks
  const [past, setPast] = useState<SlidePage[][]>([]);
  const [future, setFuture] = useState<SlidePage[][]>([]);

  // View & Sidebar states
  const [zoomMode, setZoomMode] = useState<"fit" | "0.5" | "0.75" | "1" | "1.25">("fit");
  const [showRuler, setShowRuler] = useState(true);
  const [gridView, setGridView] = useState(false);
  const [showNotes, setShowNotes] = useState(true);
  const [rightPanel, setRightPanel] = useState<
    null | "themes" | "motion" | "comments"
  >("themes");

  // Live in-canvas Motion Preview
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewStep, setPreviewStep] = useState(0);
  const [previewRunKey, setPreviewRunKey] = useState(0);

  // Modals & Collaboration
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageUrlDraft, setImageUrlDraft] = useState("");
  const [showShare, setShowShare] = useState(false);
  const [presentingIndex, setPresentingIndex] = useState<number | null>(null);
  const [commentDraft, setCommentDraft] = useState("");

  // Refs
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const imageFileRef = useRef<HTMLInputElement>(null);
  const [fitScale, setFitScale] = useState(0.82);

  const dragRef = useRef<{
    mode: "move" | "resize";
    handle?: "nw" | "ne" | "sw" | "se";
    elId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    snapshotRecorded: boolean;
  } | null>(null);

  const activeSlideIndex = Math.max(
    0,
    slides.findIndex((s) => s.id === activeSlideId)
  );
  const activeSlide = slides[activeSlideIndex] ?? slides[0];
  const activeTheme = useMemo(() => getSlideTheme(themeId), [themeId]);
  const selectedEl =
    activeSlide?.elements.find((e) => e.id === selectedElId) ?? null;

  const stageScale = zoomMode === "fit" ? fitScale : Number(zoomMode);

  // Keep activeSlideId synced
  useEffect(() => {
    if (activeSlide && activeSlide.id !== activeSlideId) {
      setActiveSlideId(activeSlide.id);
    }
  }, [activeSlide, activeSlideId]);

  // Responsive stage auto-fit
  useEffect(() => {
    const updateScale = () => {
      const box = stageWrapperRef.current;
      if (!box) return;
      const padX = showRuler ? 88 : 56;
      const padY = showRuler ? 72 : 44;
      const sx = (box.clientWidth - padX) / STAGE_W;
      const sy = (box.clientHeight - padY) / STAGE_H;
      setFitScale(Math.max(0.32, Math.min(1.12, sx, sy)));
    };
    updateScale();
    const obs = new ResizeObserver(updateScale);
    if (stageWrapperRef.current) obs.observe(stageWrapperRef.current);
    return () => obs.disconnect();
  }, [rightPanel, showNotes, showRuler, gridView]);

  // Live Motion Preview Stepper (plays transition then object animations)
  useEffect(() => {
    if (!isPreviewPlaying || !activeSlide) return;
    const steps = buildAnimationSteps(activeSlide.animations ?? []);
    const transDelay =
      activeSlide.transition === "none"
        ? 150
        : Math.round((activeSlide.transitionDuration ?? 0.7) * 1000) + 150;

    if (steps.length === 0) {
      const doneTimer = setTimeout(() => setIsPreviewPlaying(false), transDelay + 800);
      return () => clearTimeout(doneTimer);
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    let elapsed = transDelay;

    steps.forEach((group, idx) => {
      timers.push(setTimeout(() => setPreviewStep(idx + 1), elapsed));
      const maxGroupMs = Math.max(
        ...group.map((g) => Math.round((g.delay + (g.anim.duration || 0.6)) * 1000))
      );
      elapsed += maxGroupMs + 450;
    });

    timers.push(setTimeout(() => setIsPreviewPlaying(false), elapsed + 600));
    return () => timers.forEach(clearTimeout);
  }, [isPreviewPlaying, previewRunKey, activeSlide]);

  // Autosave to MongoDB
  const payload = useMemo(
    () => ({ title, starred, themeId, slides, comments }),
    [title, starred, themeId, slides, comments]
  );

  const persistDeck = useCallback(
    async (data: typeof payload) => {
      const res = await fetch(`/api/slides/${deck._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Save failed");
      const json = await res.json();
      if (json.deck) onUpdated(json.deck);
    },
    [deck._id, onUpdated]
  );

  const saveStatus = useAutosave(payload, persistDeck, 900);

  const mutateSlides = useCallback(
    (updater: (prev: SlidePage[]) => SlidePage[], recordHistory = true) => {
      setSlides((prev) => {
        if (recordHistory) {
          setPast((h) => [...h.slice(-39), prev]);
          setFuture([]);
        }
        return updater(prev);
      });
    },
    []
  );

  const mutateActiveSlide = useCallback(
    (updater: (slide: SlidePage) => SlidePage, recordHistory = true) => {
      if (!activeSlide) return;
      mutateSlides(
        (prev) => prev.map((s) => (s.id === activeSlide.id ? updater(s) : s)),
        recordHistory
      );
    },
    [activeSlide, mutateSlides]
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const prev = prevPast[prevPast.length - 1];
      setFuture((f) => [slides, ...f]);
      setSlides(prev);
      return prevPast.slice(0, -1);
    });
  }, [slides]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p, slides]);
      setSlides(next);
      return prevFuture.slice(1);
    });
  }, [slides]);

  /* ---------------- Slide & Layout Operations ---------------- */

  const handleAddSlide = (layout: SlideLayoutKind) => {
    const fresh = createSlideFromLayout(layout, themeId);
    mutateSlides((prev) => {
      const next = [...prev];
      next.splice(activeSlideIndex + 1, 0, fresh);
      return next;
    });
    setActiveSlideId(fresh.id);
    setSelectedElId(null);
    setEditingElId(null);
  };

  const handleApplyLayoutToCurrent = (layout: SlideLayoutKind) => {
    const fresh = createSlideFromLayout(layout, themeId);
    mutateActiveSlide((s) => ({
      ...s,
      layout,
      elements: fresh.elements,
      animations: [],
    }));
    setSelectedElId(null);
  };

  const handleDuplicateSlide = (idx: number) => {
    const src = slides[idx];
    if (!src) return;
    const idMap = new Map<string, string>();
    const copiedEls = src.elements.map((el) => {
      const nextId = `el-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      idMap.set(el.id, nextId);
      return { ...el, id: nextId, style: { ...el.style } };
    });

    const copy: SlidePage = {
      ...src,
      id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      elements: copiedEls,
      animations: (src.animations ?? []).map((a) => ({
        ...a,
        id: `anim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        elementId: idMap.get(a.elementId) || a.elementId,
      })),
    };
    mutateSlides((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setActiveSlideId(copy.id);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slides.length <= 1) return;
    const nextSlides = slides.filter((_, i) => i !== idx);
    mutateSlides(() => nextSlides);
    const fallback = nextSlides[Math.max(0, idx - 1)];
    if (fallback) setActiveSlideId(fallback.id);
    setSelectedElId(null);
  };

  const handleReorderSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    mutateSlides((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  /* ---------------- Element Operations ---------------- */

  const addTextBox = () => {
    const newEl: SlideElement = {
      id: `el-${Date.now()}`,
      type: "text",
      x: 160,
      y: 180,
      width: 440,
      height: 84,
      content: "Click twice to edit text",
      style: {
        fontSize: 22,
        color: activeTheme.bodyColor,
        fontFamily: activeTheme.fontFamily,
        align: "left",
        zIndex: (activeSlide?.elements.length ?? 0) + 2,
      },
    };
    mutateActiveSlide((s) => ({ ...s, elements: [...s.elements, newEl] }));
    setSelectedElId(newEl.id);
    setEditingElId(newEl.id);
  };

  const addShape = (shapeKind: "rect" | "rounded" | "circle" | "line" | "arrow") => {
    const newEl: SlideElement = {
      id: `el-${Date.now()}`,
      type: "shape",
      shapeKind,
      x: 260,
      y: 190,
      width:
        shapeKind === "line" || shapeKind === "arrow"
          ? 320
          : shapeKind === "circle"
          ? 160
          : 240,
      height: shapeKind === "line" ? 6 : shapeKind === "arrow" ? 28 : 160,
      content: "",
      style: {
        bgColor: activeTheme.accent,
        borderRadius: shapeKind === "rounded" ? 18 : 0,
        opacity: 0.92,
        zIndex: (activeSlide?.elements.length ?? 0) + 1,
      },
    };
    mutateActiveSlide((s) => ({ ...s, elements: [...s.elements, newEl] }));
    setSelectedElId(newEl.id);
  };

  const insertImageSource = (src: string) => {
    if (!src.trim()) return;
    const newEl: SlideElement = {
      id: `el-${Date.now()}`,
      type: "image",
      x: 240,
      y: 110,
      width: 460,
      height: 300,
      content: src.trim(),
      style: { zIndex: (activeSlide?.elements.length ?? 0) + 2 },
    };
    mutateActiveSlide((s) => ({ ...s, elements: [...s.elements, newEl] }));
    setSelectedElId(newEl.id);
    setImageUrlDraft("");
    setImageModalOpen(false);
  };

  const handleUploadImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") insertImageSource(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const updateSelectedStyle = useCallback(
    (patch: Partial<SlideElementStyle>) => {
      if (!selectedElId) return;
      mutateActiveSlide((s) => ({
        ...s,
        elements: s.elements.map((el) =>
          el.id === selectedElId ? { ...el, style: { ...el.style, ...patch } } : el
        ),
      }));
    },
    [selectedElId, mutateActiveSlide]
  );

  const deleteSelectedElement = useCallback(() => {
    if (!selectedElId) return;
    mutateActiveSlide((s) => ({
      ...s,
      elements: s.elements.filter((el) => el.id !== selectedElId),
      animations: (s.animations ?? []).filter((a) => a.elementId !== selectedElId),
    }));
    setSelectedElId(null);
    setEditingElId(null);
  }, [selectedElId, mutateActiveSlide]);

  const duplicateSelectedElement = useCallback(() => {
    if (!selectedEl) return;
    const copy: SlideElement = {
      ...selectedEl,
      id: `el-${Date.now()}`,
      x: Math.min(STAGE_W - 40, selectedEl.x + 24),
      y: Math.min(STAGE_H - 40, selectedEl.y + 24),
      style: { ...selectedEl.style, zIndex: (selectedEl.style.zIndex ?? 1) + 1 },
    };
    mutateActiveSlide((s) => ({ ...s, elements: [...s.elements, copy] }));
    setSelectedElId(copy.id);
  }, [selectedEl, mutateActiveSlide]);

  const shiftZIndex = (delta: 1 | -1) => {
    if (!selectedEl) return;
    updateSelectedStyle({ zIndex: Math.max(0, (selectedEl.style.zIndex ?? 1) + delta) });
  };

  /* ---------------- Theme Handlers ---------------- */

  const applyThemeToDeck = (nextThemeId: string) => {
    const nextTheme = getSlideTheme(nextThemeId);
    const prevTheme = activeTheme;
    setThemeId(nextThemeId);

    mutateSlides((prev) =>
      prev.map((slide) => ({
        ...slide,
        background: undefined,
        elements: slide.elements.map((el) => {
          const nextStyle = { ...el.style, fontFamily: nextTheme.fontFamily };
          if (el.type === "text") {
            if (!el.style.color || el.style.color === prevTheme.titleColor) {
              nextStyle.color = nextTheme.titleColor;
            } else if (el.style.color === prevTheme.bodyColor) {
              nextStyle.color = nextTheme.bodyColor;
            } else if (el.style.color === prevTheme.mutedColor) {
              nextStyle.color = nextTheme.mutedColor;
            } else if (el.style.color === prevTheme.accent) {
              nextStyle.color = nextTheme.accent;
            }
          } else if (el.type === "shape") {
            if (el.style.bgColor === prevTheme.accent) nextStyle.bgColor = nextTheme.accent;
            else if (el.style.bgColor === prevTheme.surfaceBg) {
              nextStyle.bgColor = nextTheme.surfaceBg;
            }
          }
          return { ...el, style: nextStyle };
        }),
      }))
    );
  };


  /* ---------------- Drag & Resize Pointer Loop ---------------- */

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const dx = (e.clientX - drag.startX) / stageScale;
      const dy = (e.clientY - drag.startY) / stageScale;
      const recordOnce = !drag.snapshotRecorded;
      if (recordOnce) drag.snapshotRecorded = true;

      mutateActiveSlide((s) => ({
        ...s,
        elements: s.elements.map((el) => {
          if (el.id !== drag.elId) return el;

          if (drag.mode === "move") {
            return {
              ...el,
              x: Math.round(drag.origX + dx),
              y: Math.round(drag.origY + dy),
            };
          }

          let nextX = drag.origX;
          let nextY = drag.origY;
          let nextW = drag.origW;
          let nextH = drag.origH;
          const minSize = el.shapeKind === "line" ? 4 : 32;

          if (drag.handle === "se") {
            nextW = Math.max(minSize, drag.origW + dx);
            nextH = Math.max(minSize, drag.origH + dy);
          } else if (drag.handle === "sw") {
            nextW = Math.max(minSize, drag.origW - dx);
            nextX = drag.origX + (drag.origW - nextW);
            nextH = Math.max(minSize, drag.origH + dy);
          } else if (drag.handle === "ne") {
            nextW = Math.max(minSize, drag.origW + dx);
            nextH = Math.max(minSize, drag.origH - dy);
            nextY = drag.origY + (drag.origH - nextH);
          } else if (drag.handle === "nw") {
            nextW = Math.max(minSize, drag.origW - dx);
            nextX = drag.origX + (drag.origW - nextW);
            nextH = Math.max(minSize, drag.origH - dy);
            nextY = drag.origY + (drag.origH - nextH);
          }

          return {
            ...el,
            x: Math.round(nextX),
            y: Math.round(nextY),
            width: Math.round(nextW),
            height: Math.round(nextH),
          };
        }),
      }), recordOnce);
    };

    const onUp = () => {
      dragRef.current = null;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [stageScale, mutateActiveSlide]);

  // Keyboard shortcuts (Undo/Redo, Duplicate, Delete, Bold/Italic/Underline, Arrow-Key Nudging)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      const mod = e.metaKey || e.ctrlKey;

      if (e.key === "Escape") {
        setPaintStyle(null);
        setIsPreviewPlaying(false);
        return;
      }

      if (inField) return;

      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === "d" && selectedElId) {
        e.preventDefault();
        duplicateSelectedElement();
      } else if (mod && e.key.toLowerCase() === "b" && selectedEl?.type === "text") {
        e.preventDefault();
        updateSelectedStyle({ bold: !selectedEl.style.bold });
      } else if (mod && e.key.toLowerCase() === "i" && selectedEl?.type === "text") {
        e.preventDefault();
        updateSelectedStyle({ italic: !selectedEl.style.italic });
      } else if (mod && e.key.toLowerCase() === "u" && selectedEl?.type === "text") {
        e.preventDefault();
        updateSelectedStyle({ underline: !selectedEl.style.underline });
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedElId) {
        e.preventDefault();
        deleteSelectedElement();
      } else if (
        selectedElId &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        mutateActiveSlide((s) => ({
          ...s,
          elements: s.elements.map((el) =>
            el.id === selectedElId ? { ...el, x: el.x + dx, y: el.y + dy } : el
          ),
        }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    selectedElId,
    selectedEl,
    handleUndo,
    handleRedo,
    deleteSelectedElement,
    duplicateSelectedElement,
    updateSelectedStyle,
    mutateActiveSlide,
  ]);

  const slideComments = comments.filter((c) => c.slideId === activeSlide?.id);
  const unresolvedCount = comments.filter((c) => !c.resolved).length;
  const previewMotion = getSlideTransitionMotion(activeSlide?.transition || "none");

  return (
    <div className="flex h-full flex-col bg-[#F8FAFC] overflow-hidden">
      <input
        ref={imageFileRef}
        type="file"
        accept="image/*"
        onChange={handleUploadImageFile}
        className="hidden"
      />

      {/* Top Header, 10-Item Menu Bar & Pill Toolbar */}
      <SlidesChrome
        title={title}
        starred={starred}
        saveStatus={saveStatus}
        unresolvedComments={unresolvedCount}
        rightPanel={rightPanel}
        activeTheme={activeTheme}
        slideBackground={activeSlide?.background}
        selectedEl={selectedEl}
        zoomMode={zoomMode}
        showRuler={showRuler}
        showNotes={showNotes}
        gridView={gridView}
        paintActive={Boolean(paintStyle)}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onTitleChange={setTitle}
        onToggleStar={() => setStarred((s) => !s)}
        onBack={onBack}
        onTogglePanel={(panel) => setRightPanel((p) => (p === panel ? null : panel))}
        onPresentFromCurrent={() => setPresentingIndex(activeSlideIndex)}
        onPresentFromStart={() => setPresentingIndex(0)}
        onOpenShare={() => setShowShare(true)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onPrint={() => window.print()}
        onTogglePaintFormat={() =>
          setPaintStyle((prev) => (prev ? null : selectedEl ? { ...selectedEl.style } : null))
        }
        onZoomChange={setZoomMode}
        onClearSelection={() => {
          setSelectedElId(null);
          setEditingElId(null);
        }}
        onAddSlide={handleAddSlide}
        onApplyLayout={handleApplyLayoutToCurrent}
        onDuplicateSlide={() => handleDuplicateSlide(activeSlideIndex)}
        onDeleteSlide={() => handleDeleteSlide(activeSlideIndex)}
        onAddTextBox={addTextBox}
        onAddShape={addShape}
        onOpenImageModal={() => setImageModalOpen(true)}
        onUpdateSelectedStyle={updateSelectedStyle}
        onDuplicateSelected={duplicateSelectedElement}
        onDeleteSelected={deleteSelectedElement}
        onShiftZIndex={shiftZIndex}
        onSlideBgChange={(hex) => mutateActiveSlide((s) => ({ ...s, background: hex }))}
        onResetSlideBg={() => mutateActiveSlide((s) => ({ ...s, background: undefined }))}
        onToggleRuler={() => setShowRuler((r) => !r)}
        onToggleNotes={() => setShowNotes((n) => !n)}
        onToggleGridView={() => setGridView((g) => !g)}
      />

      {/* Main Editor Body */}
      <div className="print:hidden flex flex-1 min-h-0 overflow-hidden">
        {gridView ? (
          /* Slide Sorter Grid View */
          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {slides.map((slide, idx) => (
                <div
                  key={slide.id}
                  onClick={() => {
                    setActiveSlideId(slide.id);
                    setGridView(false);
                  }}
                  className={`group rounded-2xl border bg-white p-3 transition-all cursor-pointer ${
                    slide.id === activeSlide?.id
                      ? "border-blue-600 ring-2 ring-blue-500/20 shadow-sm"
                      : "border-slate-200 hover:border-blue-300"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">Slide {idx + 1}</span>
                    <div
                      className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleDuplicateSlide(idx)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {slides.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSlide(idx)}
                          className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="relative h-[168px] w-full overflow-hidden rounded-lg border border-slate-100">
                    <div
                      style={{
                        transform: "scale(0.31)",
                        transformOrigin: "top left",
                        width: STAGE_W,
                        height: STAGE_H,
                      }}
                      className="pointer-events-none"
                    >
                      <StaticSlideCanvas slide={slide} themeId={themeId} />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => handleAddSlide("title_body")}
                className="flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/70 text-xs font-semibold text-slate-500 hover:border-blue-400 hover:bg-blue-50/30 hover:text-blue-700 cursor-pointer"
              >
                <Plus className="h-5 w-5" /> Add new slide
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Left WYSIWYG Filmstrip */}
            <aside className="flex w-52 shrink-0 flex-col border-r border-slate-200/80 bg-white">
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                {slides.map((slide, idx) => {
                  const isCurrent = slide.id === activeSlide?.id;
                  const hasMotion =
                    (slide.transition && slide.transition !== "none") ||
                    (slide.animations?.length ?? 0) > 0;

                  return (
                    <div
                      key={slide.id}
                      onClick={() => {
                        setActiveSlideId(slide.id);
                        setSelectedElId(null);
                        setEditingElId(null);
                        setIsPreviewPlaying(false);
                      }}
                      className="group flex items-start gap-2 cursor-pointer"
                    >
                      <div className="flex w-4 flex-col items-end gap-1 pt-1">
                        <span
                          className={`text-[11px] font-semibold ${
                            isCurrent ? "text-blue-600" : "text-slate-400"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        {hasMotion && (
                          <Tooltip label="Slide has transition or animation">
                            <Layers className="h-3 w-3 text-amber-500" />
                          </Tooltip>
                        )}
                      </div>

                      <div className="relative flex-1">
                        <div
                          className={`relative h-[96px] w-[170px] overflow-hidden rounded-lg border bg-white transition-all ${
                            isCurrent
                              ? "border-blue-600 ring-2 ring-blue-500/20 shadow-xs"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div
                            style={{
                              transform: `scale(${170 / STAGE_W})`,
                              transformOrigin: "top left",
                              width: STAGE_W,
                              height: STAGE_H,
                            }}
                            className="pointer-events-none"
                          >
                            <StaticSlideCanvas slide={slide} themeId={themeId} />
                          </div>
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-1 top-1 flex items-center gap-0.5 rounded-md bg-white/95 p-0.5 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleReorderSlide(idx, -1)}
                            className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === slides.length - 1}
                            onClick={() => handleReorderSlide(idx, 1)}
                            className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateSlide(idx)}
                            className="rounded p-0.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          {slides.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSlide(idx)}
                              className="rounded p-0.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
                <Tooltip label="Grid view">
                  <button
                    type="button"
                    onClick={() => setGridView(true)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                </Tooltip>
                <button
                  type="button"
                  onClick={() => handleAddSlide("title_body")}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> New slide
                </button>
              </div>
            </aside>

            {/* Center Stage (Rulers + Interactive 16:9 Canvas + Speaker Notes) */}
            <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
              <div
                ref={stageWrapperRef}
                onMouseDown={() => {
                  setSelectedElId(null);
                  setEditingElId(null);
                }}
                className={`relative flex flex-1 items-center justify-center overflow-auto bg-[#F1F5F9]/80 ${
                  paintStyle ? "cursor-cell" : ""
                }`}
              >
                {/* Top & Left Inch Rulers */}
                {showRuler && (
                  <>
                    <div className="pointer-events-none absolute left-5 right-0 top-0 z-10 flex h-5 items-end border-b border-slate-200/80 bg-[#F8FAFC]/90 px-12 text-[9px] font-mono text-slate-400">
                      {Array.from({ length: 10 }, (_, i) => (
                        <span key={i} className="flex-1 border-l border-slate-300/70 pl-1">
                          {i + 1}
                        </span>
                      ))}
                    </div>
                    <div className="pointer-events-none absolute bottom-0 left-0 top-5 z-10 flex w-5 flex-col border-r border-slate-200/80 bg-[#F8FAFC]/90 py-8 text-[9px] font-mono text-slate-400">
                      {Array.from({ length: 6 }, (_, i) => (
                        <span
                          key={i}
                          className="flex flex-1 items-start justify-center border-t border-slate-300/70 pt-0.5"
                        >
                          {i + 1}
                        </span>
                      ))}
                    </div>
                  </>
                )}

                {activeSlide && (
                  <div
                    style={{
                      width: STAGE_W * stageScale,
                      height: STAGE_H * stageScale,
                      perspective: "1400px",
                    }}
                    className="relative shadow-[0_6px_28px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/90"
                  >
                    {isPreviewPlaying ? (
                      /* Live In-Editor Motion Preview */
                      <motion.div
                        key={`prev-${previewRunKey}`}
                        {...previewMotion}
                        transition={{
                          duration:
                            activeSlide.transition === "none"
                              ? 0
                              : activeSlide.transitionDuration ?? 0.7,
                          ease: "easeInOut",
                        }}
                        style={{
                          width: STAGE_W,
                          height: STAGE_H,
                          transform: `scale(${stageScale})`,
                          transformOrigin: "top left",
                        }}
                      >
                        <AnimatedSlideCanvas
                          slide={activeSlide}
                          themeId={themeId}
                          completedSteps={previewStep}
                        />
                      </motion.div>
                    ) : (
                      /* Interactive Editable Stage */
                      <div
                        style={{
                          width: STAGE_W,
                          height: STAGE_H,
                          transform: `scale(${stageScale})`,
                          transformOrigin: "top left",
                          background:
                            activeSlide.background ||
                            activeTheme.bgGradient ||
                            activeTheme.bg,
                          fontFamily: activeTheme.fontFamily,
                        }}
                        className="relative overflow-hidden"
                      >
                        <ThemeDecorationLayer theme={activeTheme} />

                        {[...activeSlide.elements]
                          .sort((a, b) => (a.style.zIndex ?? 1) - (b.style.zIndex ?? 1))
                          .map((el) => {
                            const isSelected = el.id === selectedElId;
                            const isEditing = el.id === editingElId;

                            return (
                              <div
                                key={el.id}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  if (paintStyle) {
                                    mutateActiveSlide((s) => ({
                                      ...s,
                                      elements: s.elements.map((item) =>
                                        item.id === el.id
                                          ? { ...item, style: { ...item.style, ...paintStyle } }
                                          : item
                                      ),
                                    }));
                                    setPaintStyle(null);
                                    setSelectedElId(el.id);
                                    return;
                                  }

                                  setSelectedElId(el.id);
                                  if (isEditing) return;
                                  dragRef.current = {
                                    mode: "move",
                                    elId: el.id,
                                    startX: e.clientX,
                                    startY: e.clientY,
                                    origX: el.x,
                                    origY: el.y,
                                    origW: el.width,
                                    origH: el.height,
                                    snapshotRecorded: false,
                                  };
                                }}
                                onDoubleClick={(e) => {
                                  e.stopPropagation();
                                  if (el.type === "text") {
                                    setSelectedElId(el.id);
                                    setEditingElId(el.id);
                                  }
                                }}
                                style={{
                                  position: "absolute",
                                  left: el.x,
                                  top: el.y,
                                  width: el.width,
                                  height: el.height,
                                  zIndex: el.style.zIndex ?? 1,
                                  opacity: el.style.opacity ?? 1,
                                }}
                                className={`group select-none ${
                                  isEditing ? "cursor-text" : "cursor-move"
                                } ${
                                  isSelected
                                    ? "ring-2 ring-blue-500 ring-offset-1"
                                    : "hover:ring-1 hover:ring-blue-400/50"
                                }`}
                              >
                                {el.type === "text" && isEditing ? (
                                  <textarea
                                    autoFocus
                                    value={el.content}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onChange={(e) =>
                                      mutateActiveSlide(
                                        (s) => ({
                                          ...s,
                                          elements: s.elements.map((item) =>
                                            item.id === el.id
                                              ? { ...item, content: e.target.value }
                                              : item
                                          ),
                                        }),
                                        false
                                      )
                                    }
                                    onBlur={() => setEditingElId(null)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Escape") setEditingElId(null);
                                    }}
                                    style={{
                                      color: el.style.color || activeTheme.bodyColor,
                                      fontFamily: el.style.fontFamily || activeTheme.fontFamily,
                                      fontSize: `${el.style.fontSize ?? 20}px`,
                                      fontWeight: el.style.bold ? 700 : 400,
                                      fontStyle: el.style.italic ? "italic" : "normal",
                                      textDecoration: el.style.underline ? "underline" : "none",
                                      textAlign: el.style.align || "left",
                                    }}
                                    className="h-full w-full resize-none bg-transparent px-2 py-1 leading-snug focus:outline-none"
                                  />
                                ) : (
                                  <div className="pointer-events-none h-full w-full">
                                    <SlideElementContent el={el} theme={activeTheme} />
                                  </div>
                                )}

                                {/* 4 Corner Resize Handles */}
                                {isSelected && !isEditing && (
                                  <>
                                    {(["nw", "ne", "sw", "se"] as const).map((handle) => {
                                      const posClass =
                                        handle === "nw"
                                          ? "-left-1.5 -top-1.5 cursor-nwse-resize"
                                          : handle === "ne"
                                          ? "-right-1.5 -top-1.5 cursor-nesw-resize"
                                          : handle === "sw"
                                          ? "-left-1.5 -bottom-1.5 cursor-nesw-resize"
                                          : "-right-1.5 -bottom-1.5 cursor-nwse-resize";
                                      return (
                                        <span
                                          key={handle}
                                          onMouseDown={(e) => {
                                            e.stopPropagation();
                                            dragRef.current = {
                                              mode: "resize",
                                              handle,
                                              elId: el.id,
                                              startX: e.clientX,
                                              startY: e.clientY,
                                              origX: el.x,
                                              origY: el.y,
                                              origW: el.width,
                                              origH: el.height,
                                              snapshotRecorded: false,
                                            };
                                          }}
                                          className={`absolute h-3 w-3 rounded-xs border border-blue-600 bg-white shadow-xs ${posClass}`}
                                        />
                                      );
                                    })}
                                  </>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Collapsible Speaker Notes Footer */}
              <div className="shrink-0 border-t border-slate-200/80 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNotes((s) => !s)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <StickyNote className="h-3.5 w-3.5 text-amber-500" />
                    Speaker notes
                  </button>
                  <span className="text-[11px] text-slate-400">
                    Slide {activeSlideIndex + 1} of {slides.length}
                  </span>
                </div>
                {showNotes && activeSlide && (
                  <textarea
                    rows={2}
                    value={activeSlide.notes}
                    onChange={(e) =>
                      mutateActiveSlide((s) => ({ ...s, notes: e.target.value }), false)
                    }
                    placeholder="Click to add speaker notes..."
                    className="w-full resize-none px-4 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
                  />
                )}
              </div>
            </div>
          </>
        )}

        {/* Right Sidebars: 23 Themes, Motion, Comments */}
        {rightPanel === "themes" && (
          <SlidesThemesDrawer
            activeThemeId={activeTheme.id}
            onSelectTheme={applyThemeToDeck}
            onClose={() => setRightPanel(null)}
          />
        )}

        {rightPanel === "motion" && activeSlide && (
          <SlidesMotionPanel
            slide={activeSlide}
            selectedEl={selectedEl}
            isPreviewPlaying={isPreviewPlaying}
            onUpdateTransition={(transition, transitionDuration) =>
              mutateActiveSlide((s) => ({ ...s, transition, transitionDuration }))
            }
            onApplyTransitionToAll={() => {
              const { transition, transitionDuration } = activeSlide;
              mutateSlides((prev) =>
                prev.map((s) => ({ ...s, transition, transitionDuration }))
              );
            }}
            onAddAnimation={(elementId) =>
              mutateActiveSlide((s) => ({
                ...s,
                animations: [
                  ...(s.animations ?? []),
                  {
                    id: `anim-${Date.now()}`,
                    elementId,
                    effect: "fade_in",
                    trigger: "on_click",
                    duration: 0.6,
                  },
                ],
              }))
            }
            onUpdateAnimation={(animId, patch: Partial<SlideObjectAnimation>) =>
              mutateActiveSlide((s) => ({
                ...s,
                animations: (s.animations ?? []).map((a) =>
                  a.id === animId ? { ...a, ...patch } : a
                ),
              }))
            }
            onDeleteAnimation={(animId) =>
              mutateActiveSlide((s) => ({
                ...s,
                animations: (s.animations ?? []).filter((a) => a.id !== animId),
              }))
            }
            onReorderAnimation={(animId, dir) =>
              mutateActiveSlide((s) => {
                const list = [...(s.animations ?? [])];
                const idx = list.findIndex((a) => a.id === animId);
                const target = idx + dir;
                if (idx === -1 || target < 0 || target >= list.length) return s;
                const [moved] = list.splice(idx, 1);
                list.splice(target, 0, moved);
                return { ...s, animations: list };
              })
            }
            onSelectElement={(elId) => setSelectedElId(elId)}
            onTogglePreview={() => {
              if (isPreviewPlaying) setIsPreviewPlaying(false);
              else {
                setSelectedElId(null);
                setEditingElId(null);
                setPreviewStep(0);
                setPreviewRunKey((k) => k + 1);
                setIsPreviewPlaying(true);
              }
            }}
            onClose={() => setRightPanel(null)}
          />
        )}

        {rightPanel === "comments" && (
          <aside className="flex w-80 shrink-0 flex-col border-l border-slate-200/80 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <span className="text-xs font-semibold text-slate-900">
                Slide {activeSlideIndex + 1} Comments ({slideComments.length})
              </span>
              <button
                type="button"
                onClick={() => setRightPanel(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!commentDraft.trim() || !activeSlide) return;
                setComments((prev) => [
                  {
                    id: crypto.randomUUID(),
                    slideId: activeSlide.id,
                    author: "Workspace User",
                    text: commentDraft.trim(),
                    resolved: false,
                    createdAt: new Date().toISOString(),
                  },
                  ...prev,
                ]);
                setCommentDraft("");
              }}
              className="flex gap-1.5 border-b border-slate-100 p-3"
            >
              <input
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Comment on this slide..."
                className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>

            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {slideComments.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No comments on this slide yet.
                </p>
              ) : (
                slideComments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-3 space-y-1 ${
                      c.resolved
                        ? "border-slate-100 bg-slate-50 opacity-60"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-800">{c.author}</span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setComments((prev) =>
                              prev.map((x) =>
                                x.id === c.id ? { ...x, resolved: !x.resolved } : x
                              )
                            )
                          }
                          className="rounded p-0.5 text-slate-400 hover:text-emerald-600 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setComments((prev) => prev.filter((x) => x.id !== c.id))
                          }
                          className="rounded p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">{c.text}</p>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Print-Only Deck View */}
      <div className="hidden print:block bg-white">
        {slides.map((s) => (
          <div key={s.id} className="break-after-page mb-4">
            <StaticSlideCanvas slide={s} themeId={themeId} />
          </div>
        ))}
      </div>

      {/* Insert Image Modal */}
      <AnimatePresence>
        {imageModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setImageModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[1px]"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">Insert image</span>
                <button
                  type="button"
                  onClick={() => setImageModalOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => imageFileRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-5 text-xs font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50/40 cursor-pointer"
              >
                <Upload className="h-4 w-4 text-blue-600" /> Upload image from computer
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  insertImageSource(imageUrlDraft);
                }}
                className="space-y-2"
              >
                <p className="text-[11px] font-medium text-slate-500">Or paste an image URL</p>
                <div className="flex gap-2">
                  <input
                    value={imageUrlDraft}
                    onChange={(e) => setImageUrlDraft(e.target.value)}
                    placeholder="https://images.unsplash.com/..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Insert
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share Dialog */}
      <ShareDialog
        open={showShare}
        docId={deck._id}
        title={title}
        resourceType="slide"
        onClose={() => setShowShare(false)}
      />

      {/* Fullscreen Slideshow Presenter */}
      {presentingIndex !== null && (
        <SlidesPresenter
          slides={slides}
          themeId={themeId}
          initialIndex={presentingIndex}
          onClose={() => setPresentingIndex(null)}
        />
      )}
    </div>
  );
}
