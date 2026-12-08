"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bold,
  Check,
  ChevronDown,
  Circle,
  Cloud,
  Copy,
  Image as ImageIcon,
  Italic,
  Layers,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  Minus,
  MousePointer2,
  PaintBucket,
  PaintRoller,
  Palette,
  Play,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Search,
  Sparkles,
  Square,
  Star,
  Trash2,
  Type,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import { CustomDropdown, Tooltip } from "@/components/ui/Primitives";
import {
  SLIDE_LAYOUT_OPTIONS,
  SLIDE_THEMES,
  SlideTheme,
} from "@/components/workspace/slides/slideThemes";
import { ThemeDecorationLayer } from "@/components/workspace/slides/SlidesPresenter";
import {
  SlideElement,
  SlideElementStyle,
  SlideLayoutKind,
} from "@/types/workspace";

const SLIDE_FONTS = [
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Jakarta", value: "'Plus Jakarta Sans', sans-serif" },
  { label: "Inter", value: "Inter, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Mono", value: "'Courier New', monospace" },
];

type SlideMenuName =
  | "File"
  | "Edit"
  | "View"
  | "Insert"
  | "Format"
  | "Slide"
  | "Arrange"
  | "Tools"
  | "Help";

interface SlidesChromeProps {
  title: string;
  starred: boolean;
  saveStatus: "Saved" | "Saving..." | "Error";
  unresolvedComments: number;
  rightPanel: null | "themes" | "motion" | "comments";
  activeTheme: SlideTheme;
  slideBackground?: string;
  selectedEl: SlideElement | null;
  zoomMode: "fit" | "0.5" | "0.75" | "1" | "1.25";
  showRuler: boolean;
  showNotes: boolean;
  gridView: boolean;
  paintActive: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onTitleChange: (val: string) => void;
  onToggleStar: () => void;
  onBack: () => void;
  onTogglePanel: (panel: "themes" | "motion" | "comments") => void;
  onPresentFromCurrent: () => void;
  onPresentFromStart: () => void;
  onOpenShare: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onPrint: () => void;
  onTogglePaintFormat: () => void;
  onZoomChange: (val: "fit" | "0.5" | "0.75" | "1" | "1.25") => void;
  onClearSelection: () => void;
  onAddSlide: (layout: SlideLayoutKind) => void;
  onApplyLayout: (layout: SlideLayoutKind) => void;
  onDuplicateSlide: () => void;
  onDeleteSlide: () => void;
  onAddTextBox: () => void;
  onAddShape: (kind: "rect" | "rounded" | "circle" | "line" | "arrow") => void;
  onOpenImageModal: () => void;
  onUpdateSelectedStyle: (patch: Partial<SlideElementStyle>) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onShiftZIndex: (delta: 1 | -1) => void;
  onSlideBgChange: (hex: string) => void;
  onResetSlideBg: () => void;
  onToggleRuler: () => void;
  onToggleNotes: () => void;
  onToggleGridView: () => void;
}

export function SlidesChrome(props: SlidesChromeProps) {
  const [openMenu, setOpenMenu] = useState<SlideMenuName | null>(null);
  const [openPop, setOpenPop] = useState<
    null | "newSlide" | "layout" | "shape" | "line" | "slideshow" | "bg"
  >(null);

  const menuBarRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuBarRef.current && !menuBarRef.current.contains(target)) setOpenMenu(null);
      if (toolbarRef.current && !toolbarRef.current.contains(target)) setOpenPop(null);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setOpenPop(null);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const menuDefs: Record<
    SlideMenuName,
    { label?: string; shortcut?: string; divider?: boolean; checked?: boolean; onClick?: () => void }[]
  > = {
    File: [
      { label: "Back to Workspace Hub", onClick: props.onBack },
      { label: "Share presentation", onClick: props.onOpenShare },
      { divider: true },
      { label: "Print / Save as PDF", shortcut: "Ctrl+P", onClick: props.onPrint },
    ],
    Edit: [
      { label: "Undo", shortcut: "Ctrl+Z", onClick: props.onUndo },
      { label: "Redo", shortcut: "Ctrl+Y", onClick: props.onRedo },
      { divider: true },
      { label: "Duplicate object", shortcut: "Ctrl+D", onClick: props.onDuplicateSelected },
      { label: "Delete object", shortcut: "Del", onClick: props.onDeleteSelected },
    ],
    View: [
      { label: "Slideshow", onClick: props.onPresentFromCurrent },
      { label: "Motion", onClick: () => props.onTogglePanel("motion") },
      { divider: true },
      { label: "Show ruler", checked: props.showRuler, onClick: props.onToggleRuler },
      { label: "Show speaker notes", checked: props.showNotes, onClick: props.onToggleNotes },
      { label: "Grid view", checked: props.gridView, onClick: props.onToggleGridView },
    ],
    Insert: [
      { label: "Text box", onClick: props.onAddTextBox },
      { label: "Image...", onClick: props.onOpenImageModal },
      { label: "Rectangle", onClick: () => props.onAddShape("rect") },
      { label: "Rounded rectangle", onClick: () => props.onAddShape("rounded") },
      { label: "Circle", onClick: () => props.onAddShape("circle") },
      { label: "Arrow", onClick: () => props.onAddShape("arrow") },
      { label: "Divider line", onClick: () => props.onAddShape("line") },
      { divider: true },
      { label: "Comment", onClick: () => props.onTogglePanel("comments") },
      { label: "New slide", onClick: () => props.onAddSlide("title_body") },
    ],
    Format: [
      {
        label: "Bold",
        onClick: () => props.onUpdateSelectedStyle({ bold: !props.selectedEl?.style.bold }),
      },
      {
        label: "Italic",
        onClick: () => props.onUpdateSelectedStyle({ italic: !props.selectedEl?.style.italic }),
      },
      {
        label: "Underline",
        onClick: () =>
          props.onUpdateSelectedStyle({ underline: !props.selectedEl?.style.underline }),
      },
      { divider: true },
      { label: "Align Left", onClick: () => props.onUpdateSelectedStyle({ align: "left" }) },
      { label: "Align Center", onClick: () => props.onUpdateSelectedStyle({ align: "center" }) },
      { label: "Align Right", onClick: () => props.onUpdateSelectedStyle({ align: "right" }) },
    ],
    Slide: [
      { label: "New slide", onClick: () => props.onAddSlide("title_body") },
      { label: "Duplicate slide", onClick: props.onDuplicateSlide },
      { label: "Delete slide", onClick: props.onDeleteSlide },
      { divider: true },
      { label: "Change theme", onClick: () => props.onTogglePanel("themes") },
      { label: "Transition & Motion", onClick: () => props.onTogglePanel("motion") },
    ],
    Arrange: [
      { label: "Bring forward", onClick: () => props.onShiftZIndex(1) },
      { label: "Send backward", onClick: () => props.onShiftZIndex(-1) },
    ],
    Tools: [
      { label: "Open Speaker Notes", onClick: props.onToggleNotes },
      { label: "Open Comments", onClick: () => props.onTogglePanel("comments") },
    ],
    Help: [
      { label: "Keyboard shortcuts (Ctrl+Z, Ctrl+D, Del)", onClick: () => {} },
    ],
  };

  const menuNames: SlideMenuName[] = [
    "File",
    "Edit",
    "View",
    "Insert",
    "Format",
    "Slide",
    "Arrange",
    "Tools",
    "Help",
  ];

  const btn = (active?: boolean) =>
    `rounded-md p-1.5 transition-colors cursor-pointer ${
      active
        ? "bg-[#D3E3FD] text-[#041E49]"
        : "text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
    }`;

  return (
    <div className="print:hidden bg-white">
      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-3 px-4 pt-2 pb-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Tooltip label="Back to Workspace Hub">
            <button
              type="button"
              onClick={props.onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white shadow-xs hover:bg-amber-600 transition-colors cursor-pointer"
            >
              <Presentation className="h-5 w-5" />
            </button>
          </Tooltip>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <input
                value={props.title}
                onChange={(e) => props.onTitleChange(e.target.value)}
                className="w-48 sm:w-64 truncate rounded-md px-1.5 py-0.5 text-[16px] font-medium text-slate-900 hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/25"
                aria-label="Presentation title"
              />
              <Tooltip label={props.starred ? "Remove star" : "Star"}>
                <button
                  type="button"
                  onClick={props.onToggleStar}
                  className="rounded-full p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <Star
                    className={`h-4 w-4 ${
                      props.starred ? "fill-amber-400 text-amber-400" : "text-slate-400"
                    }`}
                  />
                </button>
              </Tooltip>
              <span
                className={`hidden md:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  props.saveStatus === "Error" ? "bg-rose-50 text-rose-600" : "text-slate-500"
                }`}
              >
                <Cloud className="h-3.5 w-3.5" />
                {props.saveStatus}
              </span>
            </div>

            {/* 9-Item Google Slides Menu Bar */}
            <div ref={menuBarRef} className="mt-0.5 flex flex-wrap items-center gap-0.5">
              {menuNames.map((name) => {
                const isOpen = openMenu === name;
                return (
                  <div key={name} className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenu(isOpen ? null : name)}
                      onMouseEnter={() => {
                        if (openMenu && openMenu !== name) setOpenMenu(name);
                      }}
                      className={`rounded-md px-2 py-0.5 text-[13px] transition-colors cursor-pointer ${
                        isOpen
                          ? "bg-slate-200/80 text-slate-900"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {name}
                    </button>

                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          transition={{ duration: 0.1 }}
                          className="absolute left-0 top-full mt-1 z-50 w-60 rounded-xl border border-slate-200/90 bg-white py-1.5 shadow-xl shadow-slate-900/10"
                        >
                          {menuDefs[name].map((item, idx) =>
                            item.divider ? (
                              <div key={`div-${idx}`} className="my-1 h-px bg-slate-100" />
                            ) : (
                              <button
                                key={item.label}
                                type="button"
                                onClick={() => {
                                  item.onClick?.();
                                  setOpenMenu(null);
                                }}
                                className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <span className="flex items-center gap-2">
                                  <span className="w-3.5 inline-flex justify-center">
                                    {item.checked && (
                                      <Check className="h-3.5 w-3.5 text-blue-600" />
                                    )}
                                  </span>
                                  <span>{item.label}</span>
                                </span>
                                {item.shortcut && (
                                  <span className="text-[10px] text-slate-400">
                                    {item.shortcut}
                                  </span>
                                )}
                              </button>
                            )
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Header Controls: Comments, Split Slideshow, Share */}
        <div className="flex shrink-0 items-center gap-1.5">
          <Tooltip label="Open comment history">
            <button
              type="button"
              onClick={() => props.onTogglePanel("comments")}
              className={`relative rounded-full p-2 transition-colors cursor-pointer ${
                props.rightPanel === "comments"
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <MessageSquare className="h-[18px] w-[18px]" />
              {props.unresolvedComments > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-blue-600" />
              )}
            </button>
          </Tooltip>

          {/* Split Slideshow Button */}
          <div className="relative inline-flex items-center">
            <button
              type="button"
              onClick={props.onPresentFromCurrent}
              className="inline-flex items-center gap-1.5 rounded-l-full border border-slate-300 bg-white pl-4 pr-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-slate-800" />
              <span>Slideshow</span>
            </button>
            <button
              type="button"
              onClick={() => setOpenPop(openPop === "slideshow" ? null : "slideshow")}
              className="rounded-r-full border border-l-0 border-slate-300 bg-white px-2 py-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {openPop === "slideshow" && (
              <div className="absolute right-0 top-full mt-1.5 z-50 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    props.onPresentFromCurrent();
                    setOpenPop(null);
                  }}
                  className="flex w-full rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Present from current slide
                </button>
                <button
                  type="button"
                  onClick={() => {
                    props.onPresentFromStart();
                    setOpenPop(null);
                  }}
                  className="flex w-full rounded-lg px-3 py-1.5 text-left text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Start from beginning
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={props.onOpenShare}
            className="ml-1 inline-flex items-center gap-2 rounded-full bg-[#C2E7FF] px-4 py-1.5 text-xs font-semibold text-[#001D35] hover:bg-[#B2DDFB] transition-colors cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* Google Slides Pill Formatting Ribbon */}
      <div ref={toolbarRef} className="border-b border-slate-200/80 px-3 pb-2">
        <div className="mx-auto flex flex-wrap items-center gap-0.5 rounded-full bg-[#EDF2FA] px-3 py-1">
          {/* New Slide + Layout Dropdown */}
          <div className="relative inline-flex items-center">
            <Tooltip label="New slide">
              <button
                type="button"
                onClick={() => props.onAddSlide("title_body")}
                className="rounded-l-md p-1.5 text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            <Tooltip label="New slide with layout">
              <button
                type="button"
                onClick={() => setOpenPop(openPop === "newSlide" ? null : "newSlide")}
                className="rounded-r-md px-1 py-1.5 text-slate-600 hover:bg-slate-200/70 cursor-pointer"
              >
                <ChevronDown className="h-3 w-3" />
              </button>
            </Tooltip>

            {openPop === "newSlide" && (
              <div className="absolute left-0 top-full mt-2 z-50 w-60 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Insert Slide Layout (11)
                </p>
                {SLIDE_LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      props.onAddSlide(opt.id);
                      setOpenPop(null);
                    }}
                    className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-slate-800">{opt.label}</span>
                    <span className="text-[10px] text-slate-400">{opt.desc}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Tooltip label="Undo (Ctrl+Z)">
            <button
              type="button"
              disabled={!props.canUndo}
              onClick={props.onUndo}
              className="rounded-md p-1.5 text-slate-700 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip label="Redo (Ctrl+Y)">
            <button
              type="button"
              disabled={!props.canRedo}
              onClick={props.onRedo}
              className="rounded-md p-1.5 text-slate-700 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip label="Print">
            <button type="button" onClick={props.onPrint} className={btn()}>
              <Printer className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip label={props.paintActive ? "Click an object to apply style" : "Paint format"}>
            <button
              type="button"
              onClick={props.onTogglePaintFormat}
              className={btn(props.paintActive)}
            >
              <PaintRoller className="h-3.5 w-3.5" />
            </button>
          </Tooltip>

          <div className="mx-0.5">
            <CustomDropdown
              value={props.zoomMode}
              onChange={props.onZoomChange}
              widthClass="w-[68px]"
              options={[
                { label: "Fit", value: "fit" },
                { label: "50%", value: "0.5" },
                { label: "75%", value: "0.75" },
                { label: "100%", value: "1" },
                { label: "125%", value: "1.25" },
              ]}
            />
          </div>

          <div className="mx-1 h-4 w-px bg-slate-300/80" />

          {/* Select, Text, Image, Shape, Line/Arrow, Comment */}
          <Tooltip label="Select">
            <button
              type="button"
              onClick={props.onClearSelection}
              className={btn(!props.selectedEl)}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip label="Text box">
            <button type="button" onClick={props.onAddTextBox} className={btn()}>
              <Type className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
          <Tooltip label="Insert image">
            <button type="button" onClick={props.onOpenImageModal} className={btn()}>
              <ImageIcon className="h-3.5 w-3.5" />
            </button>
          </Tooltip>

          <div className="relative">
            <Tooltip label="Shape">
              <button
                type="button"
                onClick={() => setOpenPop(openPop === "shape" ? null : "shape")}
                className={btn(openPop === "shape")}
              >
                <Square className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            {openPop === "shape" && (
              <div className="absolute left-0 top-full mt-2 z-50 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    props.onAddShape("rect");
                    setOpenPop(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5" /> Rectangle
                </button>
                <button
                  type="button"
                  onClick={() => {
                    props.onAddShape("rounded");
                    setOpenPop(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 rounded" /> Rounded Box
                </button>
                <button
                  type="button"
                  onClick={() => {
                    props.onAddShape("circle");
                    setOpenPop(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Circle className="h-3.5 w-3.5" /> Circle / Oval
                </button>
              </div>
            )}
          </div>

          <div className="relative">
            <Tooltip label="Line / Arrow">
              <button
                type="button"
                onClick={() => setOpenPop(openPop === "line" ? null : "line")}
                className={btn(openPop === "line")}
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            {openPop === "line" && (
              <div className="absolute left-0 top-full mt-2 z-50 w-36 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    props.onAddShape("line");
                    setOpenPop(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" /> Line
                </button>
                <button
                  type="button"
                  onClick={() => {
                    props.onAddShape("arrow");
                    setOpenPop(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" /> Arrow
                </button>
              </div>
            )}
          </div>

          <Tooltip label="Add comment">
            <button
              type="button"
              onClick={() => props.onTogglePanel("comments")}
              className={btn(props.rightPanel === "comments")}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
            </button>
          </Tooltip>

          <div className="mx-1 h-4 w-px bg-slate-300/80" />

          {/* Either Slide Controls (Background | Layout | Theme | Transition) OR Contextual Object Controls */}
          {!props.selectedEl ? (
            <div className="flex items-center gap-1 text-xs font-medium text-slate-700">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenPop(openPop === "bg" ? null : "bg")}
                  className="rounded-md px-2.5 py-1 hover:bg-slate-200/70 cursor-pointer"
                >
                  Background
                </button>
                {openPop === "bg" && (
                  <div className="absolute left-0 top-full mt-2 z-50 w-56 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl space-y-3">
                    <p className="text-xs font-semibold text-slate-900">Slide Background</p>
                    <label className="flex items-center justify-between text-xs text-slate-600 cursor-pointer">
                      <span>Pick custom color</span>
                      <input
                        type="color"
                        value={props.slideBackground || props.activeTheme.bg}
                        onChange={(e) => props.onSlideBgChange(e.target.value)}
                        className="h-7 w-10 rounded border border-slate-200 cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        props.onResetSlideBg();
                        setOpenPop(null);
                      }}
                      className="w-full rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Reset to theme
                    </button>
                  </div>
                )}
              </div>

              <span className="h-3.5 w-px bg-slate-300/80" />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenPop(openPop === "layout" ? null : "layout")}
                  className="rounded-md px-2.5 py-1 hover:bg-slate-200/70 cursor-pointer"
                >
                  Layout
                </button>
                {openPop === "layout" && (
                  <div className="absolute left-0 top-full mt-2 z-50 w-60 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Apply Layout to Slide
                    </p>
                    {SLIDE_LAYOUT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          props.onApplyLayout(opt.id);
                          setOpenPop(null);
                        }}
                        className="flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-slate-800">{opt.label}</span>
                        <span className="text-[10px] text-slate-400">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <span className="h-3.5 w-px bg-slate-300/80" />

              <button
                type="button"
                onClick={() => props.onTogglePanel("themes")}
                className={`rounded-md px-2.5 py-1 cursor-pointer ${
                  props.rightPanel === "themes"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "hover:bg-slate-200/70"
                }`}
              >
                Theme
              </button>

              <span className="h-3.5 w-px bg-slate-300/80" />

              <button
                type="button"
                onClick={() => props.onTogglePanel("motion")}
                className={`rounded-md px-2.5 py-1 cursor-pointer ${
                  props.rightPanel === "motion"
                    ? "bg-[#D3E3FD] text-[#041E49]"
                    : "hover:bg-slate-200/70"
                }`}
              >
                Transition
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-0.5">
              {props.selectedEl.type === "text" && (
                <>
                  <CustomDropdown
                    value={props.selectedEl.style.fontFamily || SLIDE_FONTS[0].value}
                    onChange={(fontFamily) => props.onUpdateSelectedStyle({ fontFamily })}
                    widthClass="w-24"
                    options={SLIDE_FONTS}
                  />
                  <div className="mx-1 flex h-7 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        props.onUpdateSelectedStyle({
                          fontSize: Math.max(12, (props.selectedEl?.style.fontSize ?? 20) - 2),
                        })
                      }
                      className="flex h-6 w-6 items-center justify-center rounded text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="flex h-6 w-8 items-center justify-center rounded border border-slate-300 bg-white text-xs font-medium text-slate-800">
                      {props.selectedEl.style.fontSize ?? 20}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        props.onUpdateSelectedStyle({
                          fontSize: Math.min(120, (props.selectedEl?.style.fontSize ?? 20) + 2),
                        })
                      }
                      className="flex h-6 w-6 items-center justify-center rounded text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      props.onUpdateSelectedStyle({ bold: !props.selectedEl?.style.bold })
                    }
                    className={btn(props.selectedEl.style.bold)}
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      props.onUpdateSelectedStyle({ italic: !props.selectedEl?.style.italic })
                    }
                    className={btn(props.selectedEl.style.italic)}
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      props.onUpdateSelectedStyle({
                        underline: !props.selectedEl?.style.underline,
                      })
                    }
                    className={btn(props.selectedEl.style.underline)}
                  >
                    <Underline className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onUpdateSelectedStyle({ align: "left" })}
                    className={btn((props.selectedEl.style.align || "left") === "left")}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onUpdateSelectedStyle({ align: "center" })}
                    className={btn(props.selectedEl.style.align === "center")}
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onUpdateSelectedStyle({ align: "right" })}
                    className={btn(props.selectedEl.style.align === "right")}
                  >
                    <AlignRight className="h-3.5 w-3.5" />
                  </button>
                  <label
                    title="Text color"
                    className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-md hover:bg-slate-200/70 cursor-pointer"
                  >
                    <span
                      style={{
                        backgroundColor:
                          props.selectedEl.style.color || props.activeTheme.bodyColor,
                      }}
                      className="h-4 w-4 rounded-full border border-slate-400/60"
                    />
                    <input
                      type="color"
                      value={props.selectedEl.style.color || "#0F172A"}
                      onChange={(e) => props.onUpdateSelectedStyle({ color: e.target.value })}
                      className="sr-only"
                    />
                  </label>
                </>
              )}

              {props.selectedEl.type === "shape" && (
                <label
                  title="Fill color"
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                >
                  <PaintBucket className="h-3.5 w-3.5" />
                  <span
                    style={{
                      backgroundColor:
                        props.selectedEl.style.bgColor || props.activeTheme.accent,
                    }}
                    className="h-3.5 w-3.5 rounded-full border border-slate-400/50"
                  />
                  <input
                    type="color"
                    value={props.selectedEl.style.bgColor || props.activeTheme.accent}
                    onChange={(e) => props.onUpdateSelectedStyle({ bgColor: e.target.value })}
                    className="sr-only"
                  />
                </label>
              )}

              <div className="mx-1 h-4 w-px bg-slate-300/80" />

              <button
                type="button"
                onClick={() => props.onTogglePanel("motion")}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5 text-amber-500" /> Animate
              </button>

              <Tooltip label="Bring forward">
                <button type="button" onClick={() => props.onShiftZIndex(1)} className={btn()}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
              <Tooltip label="Send backward">
                <button type="button" onClick={() => props.onShiftZIndex(-1)} className={btn()}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
              <Tooltip label="Duplicate (Ctrl+D)">
                <button type="button" onClick={props.onDuplicateSelected} className={btn()}>
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
              <Tooltip label="Delete">
                <button
                  type="button"
                  onClick={props.onDeleteSelected}
                  className="rounded-md p-1.5 text-rose-600 hover:bg-rose-100/80 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- All 23 Google Slides Themes Drawer ---------------- */

export function SlidesThemesDrawer({
  activeThemeId,
  onSelectTheme,
  onClose,
}: {
  activeThemeId: string;
  onSelectTheme: (themeId: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const filtered = SLIDE_THEMES.filter((t) =>
    t.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-l border-slate-200/80 bg-white overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Sparkles className="h-4 w-4 text-amber-500" /> Themes ({SLIDE_THEMES.length})
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-100 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter 23 themes..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {filtered.map((t) => {
          const active = t.id === activeThemeId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTheme(t.id)}
              className={`group w-full overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                active
                  ? "border-blue-600 ring-2 ring-blue-500/20 shadow-xs"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              {/* Scaled Mini 16:9 Live Preview with Authentic Decor */}
              <div
                style={{
                  background: t.bgGradient || t.bg,
                  fontFamily: t.fontFamily,
                }}
                className="relative h-24 w-full overflow-hidden p-3.5 flex flex-col justify-center"
              >
                <div
                  style={{
                    transform: "scale(0.28)",
                    transformOrigin: "top left",
                    width: 960,
                    height: 540,
                  }}
                  className="pointer-events-none absolute inset-0"
                >
                  <ThemeDecorationLayer theme={t} />
                </div>
                <p
                  style={{ color: t.titleColor }}
                  className="relative z-10 text-sm font-bold leading-tight"
                >
                  {t.name}
                </p>
                <p
                  style={{ color: t.mutedColor }}
                  className="relative z-10 mt-0.5 text-[10px]"
                >
                  Subtitle & body text preview
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-3 py-1.5">
                <span className="text-[11px] font-medium text-slate-700">{t.name}</span>
                {active && <Check className="h-3.5 w-3.5 text-blue-600" />}
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
