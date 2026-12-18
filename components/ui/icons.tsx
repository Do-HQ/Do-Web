"use client";

/**
 * Every icon in the app is imported from here, never from an icon package
 * directly. The pack is Hugeicons (free, stroke rounded): soft, rounded
 * line icons that suit the squircle shapes.
 *
 * The export names are kept from the old Phosphor set so call sites never
 * change. Each takes the same props: size, weight (light = default stroke,
 * regular a little heavier, bold for small marks like checks), className, style.
 */
import {
  createContext,
  forwardRef,
  useContext,
  type CSSProperties,
} from "react";
import type * as React from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Add01Icon,
  Alert02Icon,
  AlertCircleIcon,
  Archive02Icon,
  ArrowDataTransferHorizontalIcon,
  ArrowDown01Icon,
  ArrowExpand01Icon,
  ArrowExpandIcon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowShrink02Icon,
  ArrowUp02Icon,
  ArrowUpRight01Icon,
  AtIcon,
  BubbleChatIcon,
  Calendar03Icon,
  Cancel01Icon,
  ChartHistogramIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  ComputerIcon,
  Copy01Icon,
  CreditCardIcon,
  Csv01Icon,
  Database01Icon,
  Delete02Icon,
  Download04Icon,
  DragDropVerticalIcon,
  File01Icon,
  File02Icon,
  FilterIcon,
  FlashIcon,
  GithubIcon,
  Globe02Icon,
  GoogleIcon,
  Home01Icon,
  Image01Icon,
  InboxIcon,
  InformationCircleIcon,
  KanbanIcon,
  Key01Icon,
  LeftToRightListBulletIcon,
  Link01Icon,
  Loading03Icon,
  Location01Icon,
  Logout03Icon,
  Mail01Icon,
  MailOpen01Icon,
  Menu01Icon,
  Menu02Icon,
  Message01Icon,
  Mic01Icon,
  Moon02Icon,
  MoreHorizontalIcon,
  Notification03Icon,
  Book02Icon,
  PaintBoardIcon,
  PauseIcon,
  Pdf01Icon,
  PencilEdit02Icon,
  PlayIcon,
  PlugSocketIcon,
  RepeatIcon,
  Search01Icon,
  Settings01Icon,
  ShapesIcon,
  Share08Icon,
  Shield01Icon,
  SidebarLeftIcon,
  SlidersHorizontalIcon,
  SquareLock02Icon,
  Sun03Icon,
  Table01Icon,
  TextBoldIcon,
  TextFontIcon,
  TextItalicIcon,
  Tick02Icon,
  Time04Icon,
  Undo02Icon,
  Cursor01Icon,
  Eraser01Icon,
  PenTool01Icon,
  Notebook01Icon,
  LineSquiggleIcon,
  UndoIcon,
  RedoIcon,
  CenterFocusIcon,
  Hold01Icon,
  MinusSignIcon,
  AddCircleIcon,
  SparklesIcon,
  Task01Icon,
  StickyNote02Icon,
  UnfoldMoreIcon,
  Upload04Icon,
  UserAdd01Icon,
  UserGroupIcon,
  UserIcon,
  UserRemove01Icon,
  Video01Icon,
  Video02Icon,
  ViewIcon,
  ViewOffIcon,
  VolumeHighIcon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon,
  TextUnderlineIcon,
  TextStrikethroughIcon,
  SourceCodeIcon,
  LeftToRightListNumberIcon,
  CheckListIcon,
  QuoteDownIcon,
  Heading01Icon,
  Heading02Icon,
  Heading03Icon,
  TextIcon,
  CodeSquareIcon,
} from "@hugeicons/core-free-icons";

export type IconWeight = "light" | "regular" | "bold";
export type IconProps = {
  size?: number;
  weight?: IconWeight;
  className?: string;
  style?: CSSProperties;
  "aria-hidden"?: boolean;
  "aria-label"?: string;
};

/** Any icon component from this module. */
export type Icon = React.ComponentType<IconProps>;

type Defaults = { size: number; weight: IconWeight };

/** App-wide defaults (set once in providers.tsx). */
export const IconContext = createContext<Defaults>({
  size: 16,
  weight: "light",
});

// Hugeicons are drawn at 24px with a 1.5 stroke. Scale the stroke so small
// icons stay crisp and the three weights read as clearly different.
const STROKE: Record<IconWeight, number> = {
  light: 1.6,
  regular: 1.9,
  bold: 2.4,
};

function make(icon: IconSvgElement, name: string) {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon(
    { size, weight, className, style, ...rest },
    ref,
  ) {
    const d = useContext(IconContext);
    const px = size ?? d.size;
    return (
      <HugeiconsIcon
        ref={ref}
        icon={icon}
        size={px}
        color="currentColor"
        strokeWidth={STROKE[weight ?? d.weight]}
        className={className}
        style={{ flexShrink: 0, ...style }}
        aria-hidden={rest["aria-label"] ? undefined : true}
        {...rest}
      />
    );
  });
  Icon.displayName = name;
  return Icon;
}

export const WarningCircle = make(AlertCircleIcon, "WarningCircle");
export const Warning = make(Alert02Icon, "Warning");
export const Spinner = make(Loading03Icon, "Spinner");
export const Archive = make(Archive02Icon, "Archive");
export const EnvelopeOpen = make(MailOpen01Icon, "EnvelopeOpen");
export const ArrowCounterClockwise = make(Undo02Icon, "ArrowCounterClockwise");
export const ArrowDown = make(ArrowDown01Icon, "ArrowDown");
export const ArrowLeft = make(ArrowLeft02Icon, "ArrowLeft");
export const ArrowRight = make(ArrowRight02Icon, "ArrowRight");
export const ArrowUp = make(ArrowUp02Icon, "ArrowUp");
export const ArrowUpRight = make(ArrowUpRight01Icon, "ArrowUpRight");
export const ArrowsIn = make(ArrowShrink02Icon, "ArrowsIn");
export const ArrowsLeftRight = make(
  ArrowDataTransferHorizontalIcon,
  "ArrowsLeftRight",
);
export const ArrowsOut = make(ArrowExpand01Icon, "ArrowsOut");
export const At = make(AtIcon, "At");
export const Bell = make(Notification03Icon, "Bell");
export const BookOpen = make(Book02Icon, "BookOpen");
export const CalendarBlank = make(Calendar03Icon, "CalendarBlank");
export const CaretDown = make(ArrowDown01Icon, "CaretDown");
export const CaretLeft = make(ArrowLeft01Icon, "CaretLeft");
export const CaretRight = make(ArrowRight01Icon, "CaretRight");
export const CaretUpDown = make(UnfoldMoreIcon, "CaretUpDown");
export const ChartBar = make(ChartHistogramIcon, "ChartBar");
export const ChatCircle = make(BubbleChatIcon, "ChatCircle");
export const ChatsCircle = make(Message01Icon, "ChatsCircle");
export const Check = make(Tick02Icon, "Check");
export const CheckCircle = make(CheckmarkCircle02Icon, "CheckCircle");
export const Clock = make(Clock01Icon, "Clock");
export const ClockCounterClockwise = make(Time04Icon, "ClockCounterClockwise");
export const Copy = make(Copy01Icon, "Copy");
export const CornersOut = make(ArrowExpandIcon, "CornersOut");
export const CreditCard = make(CreditCardIcon, "CreditCard");
export const Database = make(Database01Icon, "Database");
export const DotsSixVertical = make(DragDropVerticalIcon, "DotsSixVertical");
export const DotsThree = make(MoreHorizontalIcon, "DotsThree");
export const DownloadSimple = make(Download04Icon, "DownloadSimple");
export const Envelope = make(Mail01Icon, "Envelope");
export const Eye = make(ViewIcon, "Eye");
export const EyeSlash = make(ViewOffIcon, "EyeSlash");
export const File = make(File01Icon, "File");
export const FileCsv = make(Csv01Icon, "FileCsv");
export const FileImage = make(Image01Icon, "FileImage");
export const FilePdf = make(Pdf01Icon, "FilePdf");
export const FileText = make(File02Icon, "FileText");
export const FileVideo = make(Video01Icon, "FileVideo");
export const Funnel = make(FilterIcon, "Funnel");
export const Gear = make(Settings01Icon, "Gear");
export const GithubLogo = make(GithubIcon, "GithubLogo");
export const Globe = make(Globe02Icon, "Globe");
export const GoogleLogo = make(GoogleIcon, "GoogleLogo");
export const House = make(Home01Icon, "House");
export const Image = make(Image01Icon, "Image");
export const Info = make(InformationCircleIcon, "Info");
export const Kanban = make(KanbanIcon, "Kanban");
export const Key = make(Key01Icon, "Key");
export const Lightning = make(FlashIcon, "Lightning");
export const LinkSimple = make(Link01Icon, "LinkSimple");
export const List = make(Menu01Icon, "List");
export const ListBullets = make(LeftToRightListBulletIcon, "ListBullets");
export const Lock = make(SquareLock02Icon, "Lock");
export const MagnifyingGlass = make(Search01Icon, "MagnifyingGlass");
export const MagnifyingGlassMinus = make(
  ZoomOutAreaIcon,
  "MagnifyingGlassMinus",
);
export const MagnifyingGlassPlus = make(ZoomInAreaIcon, "MagnifyingGlassPlus");
export const MapPin = make(Location01Icon, "MapPin");
export const Microphone = make(Mic01Icon, "Microphone");
export const Monitor = make(ComputerIcon, "Monitor");
export const Moon = make(Moon02Icon, "Moon");
export const Palette = make(PaintBoardIcon, "Palette");
export const Pause = make(PauseIcon, "Pause");
export const PencilSimple = make(PencilEdit02Icon, "PencilSimple");
export const Play = make(PlayIcon, "Play");
export const Plugs = make(PlugSocketIcon, "Plugs");
export const Plus = make(Add01Icon, "Plus");
export const Repeat = make(RepeatIcon, "Repeat");
export const Rows = make(Menu02Icon, "Rows");
export const Shapes = make(ShapesIcon, "Shapes");
export const ShareFat = make(Share08Icon, "ShareFat");
export const ShieldCheck = make(Shield01Icon, "ShieldCheck");
export const SidebarSimple = make(SidebarLeftIcon, "SidebarSimple");
export const SignOut = make(Logout03Icon, "SignOut");
export const SlidersHorizontal = make(
  SlidersHorizontalIcon,
  "SlidersHorizontal",
);
export const SpeakerHigh = make(VolumeHighIcon, "SpeakerHigh");
export const Sun = make(Sun03Icon, "Sun");
export const Table = make(Table01Icon, "Table");
export const TextAa = make(TextFontIcon, "TextAa");
export const TextB = make(TextBoldIcon, "TextB");
export const TextItalic = make(TextItalicIcon, "TextItalic");
// Text formatting (the note toolbar).
export const TextUnderline = make(TextUnderlineIcon, "TextUnderline");
export const TextStrikethrough = make(TextStrikethroughIcon, "TextStrikethrough");
export const CodeInline = make(SourceCodeIcon, "CodeInline");
export const CodeBlock = make(CodeSquareIcon, "CodeBlock");
export const ListNumbers = make(LeftToRightListNumberIcon, "ListNumbers");
export const ListChecks = make(CheckListIcon, "ListChecks");
export const Quotes = make(QuoteDownIcon, "Quotes");
export const TextHOne = make(Heading01Icon, "TextHOne");
export const TextHTwo = make(Heading02Icon, "TextHTwo");
export const TextHThree = make(Heading03Icon, "TextHThree");
export const TextT = make(TextIcon, "TextT");
export const Cursor = make(Cursor01Icon, "Cursor");
export const Eraser = make(Eraser01Icon, "Eraser");
export const Pen = make(PenTool01Icon, "Pen");
export const Notebook = make(Notebook01Icon, "Notebook");
export const Squiggle = make(LineSquiggleIcon, "Squiggle");
export const Undo = make(UndoIcon, "Undo");
export const Redo = make(RedoIcon, "Redo");
export const FocusCenter = make(CenterFocusIcon, "FocusCenter");
export const Hand = make(Hold01Icon, "Hand");
export const Minus = make(MinusSignIcon, "Minus");
export const PlusCircle = make(AddCircleIcon, "PlusCircle");
export const Sparkle = make(SparklesIcon, "Sparkle");
export const TaskCard = make(Task01Icon, "TaskCard");
export const StickyNote = make(StickyNote02Icon, "StickyNote");
export const Trash = make(Delete02Icon, "Trash");
export const Tray = make(InboxIcon, "Tray");
export const Upload = make(Upload04Icon, "Upload");
export const User = make(UserIcon, "User");
export const UserMinus = make(UserRemove01Icon, "UserMinus");
export const UserPlus = make(UserAdd01Icon, "UserPlus");
export const UsersThree = make(UserGroupIcon, "UsersThree");
export const VideoCamera = make(Video02Icon, "VideoCamera");
export const X = make(Cancel01Icon, "X");
