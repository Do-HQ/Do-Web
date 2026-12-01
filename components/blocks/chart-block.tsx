"use client";

import { BrandLogo } from "@/components/integrations/brand-logos";
import { useProjectTasks } from "@/hooks/api/use-tasks";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Area, AreaChart, Bar, BarChart, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowCounterClockwise, Database, FileCsv, Plus, Table, Trash, Upload, X } from "@/components/ui/icons";
import { useProject } from "@/lib/project-store";
import type { Block, Task } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ChartType = "bar" | "line" | "area" | "pie";
type Source = "tasks" | "table" | "csv" | "sheet";
type TaskMetric = "status" | "owner" | "label" | "priority";
type Row = { label: string; value: number };

type ChartConfig = {
  title: string;
  type: ChartType;
  source: Source;
  metric: TaskMetric;
  rows: Row[];
  csv?: { name: string; headers: string[]; data: string[][]; labelCol: number; valueCol: number };
  sheet?: { url: string; range: string; synced: string };
};

const SAMPLE_ROWS: Row[] = [22, 30, 28, 41, 46, 52, 61, 74].map((v, i) => ({ label: `W${i + 1}`, value: v }));

const DEFAULT: ChartConfig = { title: "Newsletter signups per week", type: "bar", source: "table", metric: "status", rows: SAMPLE_ROWS };

const SOURCE_LABEL: Record<Source, string> = {
  tasks: "This project's tasks",
  table: "Table on this page",
  csv: "CSV file",
  sheet: "Google Sheet",
};

const METRIC_LABEL: Record<TaskMetric, string> = {
  status: "Tasks by status",
  owner: "Tasks by owner",
  label: "Tasks by label",
  priority: "Tasks by priority",
};

function fromTasks(tasks: Task[], metric: TaskMetric): Row[] {
  const counts = new Map<string, number>();
  const key = (t: Task) => {
    switch (metric) {
      case "status":
        return { todo: "To do", doing: "In progress", done: "Done" }[t.status];
      case "owner":
        return t.owner.kind === "pending" ? "Unassigned" : t.owner.name;
      case "label":
        return t.label ?? "No label";
      case "priority":
        return ["None", "Low", "Medium", "High", "Urgent"][t.priority] ?? "None";
    }
  };
  for (const t of tasks) counts.set(key(t), (counts.get(key(t)) ?? 0) + 1);
  return [...counts].map(([label, value]) => ({ label, value }));
}

function fromCsv(csv: NonNullable<ChartConfig["csv"]>): Row[] {
  return csv.data
    .map((r) => ({ label: r[csv.labelCol] ?? "", value: Number(String(r[csv.valueCol] ?? "").replace(/[^0-9.-]/g, "")) }))
    .filter((r) => r.label && Number.isFinite(r.value))
    .slice(0, 60);
}

function parseCsv(text: string): string[][] {
  const sep = text.split("\n")[0]?.includes("\t") ? "\t" : ",";
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")));
}

function useChart(block: Block) {
  const setProps = useProject((s) => s.setBlockProps);
  const tasks = useProjectTasks();
  const cfg: ChartConfig = { ...DEFAULT, ...(block.props?.chart as Partial<ChartConfig> | undefined) };
  const update = (patch: Partial<ChartConfig>) => setProps(block.id, { chart: { ...cfg, ...patch } });
  const rows = useMemo(() => {
    if (cfg.source === "tasks") return fromTasks(tasks, cfg.metric);
    if (cfg.source === "csv" && cfg.csv) return fromCsv(cfg.csv);
    return cfg.rows;
  }, [cfg.source, cfg.metric, cfg.csv, cfg.rows, tasks]);
  return { cfg, update, rows };
}

/** A chart whose data comes from a source you choose: this project's tasks, a table, a CSV or a Google Sheet. */
export function ChartBlock({ block }: { block: Block }) {
  const { cfg, update, rows } = useChart(block);
  const [editing, setEditing] = useState(false);
  const meta =
    cfg.source === "tasks"
      ? `${METRIC_LABEL[cfg.metric]} · live`
      : cfg.source === "csv"
        ? (cfg.csv?.name ?? "No file yet")
        : cfg.source === "sheet"
          ? `Google Sheet · synced ${cfg.sheet?.synced ?? "never"}`
          : "Table · edit to change";

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <input
          aria-label="Chart title"
          defaultValue={cfg.title}
          onBlur={(e) => e.target.value !== cfg.title && update({ title: e.target.value || DEFAULT.title })}
          className="-mx-1.5 min-w-0 flex-[0_1_auto] rounded-md bg-transparent px-1.5 py-0.5 font-semibold outline-none transition-colors hover:bg-hover-soft focus:bg-hover-soft"
          style={{ width: `${Math.max(8, cfg.title.length + 2)}ch` }}
        />
        <button type="button" onClick={() => setEditing(true)} className="inline-flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[12px] text-faint transition-colors hover:bg-hover hover:text-ink-2">
          <SourceIcon source={cfg.source} />
          {meta}
        </button>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          Edit data
        </Button>
      </div>
      <ChartView type={cfg.type} rows={rows} height={190} />
      <ChartSheet open={editing} onOpenChange={setEditing} block={block} />
    </div>
  );
}

function SourceIcon({ source, size = 12 }: { source: Source; size?: number }) {
  if (source === "csv") return <FileCsv size={size} />;
  if (source === "table") return <Table size={size} />;
  if (source === "sheet") return <BrandLogo brand="googleSheets" size={size} />;
  return <Database size={size} />;
}

const axisTick = { fontSize: 10, fill: "var(--ghost)", fontFamily: "var(--font-geist-sans), system-ui, sans-serif" };
const tooltipStyle = { background: "var(--float)", border: 0, borderRadius: 8, fontSize: 12, boxShadow: "none", color: "var(--ink)" };

function ChartView({ type, rows, height }: { type: ChartType; rows: Row[]; height: number }) {
  if (rows.length === 0)
    return (
      <div className="flex items-center justify-center rounded-xl bg-hover-soft text-faint" style={{ height }}>
        No data yet. Pick a source in Edit data.
      </div>
    );
  const data = rows.map((r) => ({ name: r.label, value: r.value }));
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <div style={{ height }} role="img" aria-label={`${type} chart: ${rows.map((r) => `${r.label} ${r.value}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        {type === "pie" ? (
          <PieChart>
            <Tooltip contentStyle={tooltipStyle} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none" animationDuration={700}>
              {data.map((d, i) => (
                <Cell key={d.name} fill={`color-mix(in oklab, var(--accent) ${Math.max(18, 100 - i * (70 / Math.max(1, data.length - 1)))}%, var(--bg))`} />
              ))}
            </Pie>
          </PieChart>
        ) : type === "line" ? (
          <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axisTick} />
            <YAxis hide domain={[0, "auto"]} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "var(--rule)" }} />
            <Line type="monotone" dataKey="value" stroke="var(--accent)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} animationDuration={700} />
          </LineChart>
        ) : type === "area" ? (
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axisTick} />
            <YAxis hide domain={[0, "auto"]} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "var(--rule)" }} />
            <Area type="monotone" dataKey="value" stroke="var(--accent)" strokeWidth={2} fill="var(--accent-soft)" animationDuration={700} />
          </AreaChart>
        ) : (
          <BarChart data={data} barCategoryGap="28%">
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axisTick} interval="preserveStartEnd" />
            <Tooltip cursor={{ fill: "var(--hover-soft)" }} contentStyle={tooltipStyle} />
            <Bar dataKey="value" radius={[6, 6, 3, 3]} animationDuration={700} animationEasing="ease-out">
              {data.map((d) => (
                <Cell key={d.name} fill={d.value === max ? "var(--accent)" : "var(--disabled)"} />
              ))}
            </Bar>
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function Chips<T extends string>({ id, value, options, onChange }: { id: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-0.5 rounded-[9px] bg-hover-soft p-0.5">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn("relative h-7 flex-1 whitespace-nowrap rounded-[7px] px-2.5 text-[12px] font-medium transition-colors", on ? "text-ink" : "text-muted hover:text-ink-2")}
          >
            {on && <motion.span layoutId={id} transition={springLayout} className="absolute inset-0 rounded-[7px] bg-bg" />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function ChartSheet({ open, onOpenChange, block }: { open: boolean; onOpenChange: (v: boolean) => void; block: Block }) {
  const { cfg, update, rows } = useChart(block);
  const label = "text-[12px] text-muted";

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Chart data">
      <div className="flex flex-col gap-7 px-5 pb-10 pt-3 sm:px-8">
        <div className="flex h-10 items-center">
          <span className="flex-1 text-[15px] font-semibold">Chart data</span>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={() => onOpenChange(false)}>
            <X size={16} />
          </Button>
        </div>

        <div className="rounded-2xl bg-hover-soft p-4">
          <p className="mb-2 font-semibold">{cfg.title}</p>
          <ChartView type={cfg.type} rows={rows} height={170} />
        </div>

        <div className="flex flex-col gap-2">
          <span className={label}>Chart type</span>
          <Chips<ChartType>
            id={`ct-${block.id}`}
            value={cfg.type}
            onChange={(type) => update({ type })}
            options={[
              { value: "bar", label: "Bar" },
              { value: "line", label: "Line" },
              { value: "area", label: "Area" },
              { value: "pie", label: "Donut" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className={label}>Where the data comes from</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(Object.keys(SOURCE_LABEL) as Source[]).map((s) => {
              const on = cfg.source === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ source: s })}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl p-3 text-left text-[12px] transition-colors",
                    on ? "bg-accent-soft text-accent-ink" : "bg-hover-soft text-ink-2 hover:bg-hover",
                  )}
                >
                  <SourceIcon source={s} size={16} />
                  <span className="font-medium leading-tight">{SOURCE_LABEL[s]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={cfg.source} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
            {cfg.source === "tasks" && <TasksSource metric={cfg.metric} onChange={(metric) => update({ metric })} />}
            {cfg.source === "table" && <TableSource rows={cfg.rows} onChange={(rows) => update({ rows })} />}
            {cfg.source === "csv" && <CsvSource csv={cfg.csv} onChange={(csv) => update({ csv })} />}
            {cfg.source === "sheet" && <SheetSource sheet={cfg.sheet} onChange={(sheet) => update({ sheet, rows: cfg.rows.length ? cfg.rows : SAMPLE_ROWS })} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </Sheet>
  );
}

function TasksSource({ metric, onChange }: { metric: TaskMetric; onChange: (m: TaskMetric) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-ink-2">Counts this project&apos;s tasks and updates as soon as a task changes. No setup needed.</p>
      <Menu>
        <MenuTrigger asChild>
          <Button variant="soft" className="self-start">
            {METRIC_LABEL[metric]}
          </Button>
        </MenuTrigger>
        <MenuContent>
          {(Object.keys(METRIC_LABEL) as TaskMetric[]).map((m) => (
            <MenuItem key={m} checked={m === metric} onSelect={() => onChange(m)}>
              {METRIC_LABEL[m]}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </div>
  );
}

function TableSource({ rows, onChange }: { rows: Row[]; onChange: (r: Row[]) => void }) {
  const set = (i: number, patch: Partial<Row>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const cell = "h-8 min-w-0 rounded-md bg-transparent px-2 text-[13px] outline-none transition-colors hover:bg-hover-soft focus:bg-hover";
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-[minmax(0,1fr)_110px_32px] gap-1 px-0 pb-1 text-[12px] text-faint">
        <span className="px-2">Label</span>
        <span className="px-2 text-right">Value</span>
      </div>
      <AnimatePresence initial={false}>
        {rows.map((r, i) => (
          <motion.div key={i} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="group grid grid-cols-[minmax(0,1fr)_110px_32px] items-center gap-1">
            <input aria-label={`Label ${i + 1}`} value={r.label} onChange={(e) => set(i, { label: e.target.value })} className={cell} />
            <input
              aria-label={`Value ${i + 1}`}
              inputMode="decimal"
              value={Number.isFinite(r.value) ? r.value : ""}
              onChange={(e) => set(i, { value: Number(e.target.value) || 0 })}
              className={cn(cell, "text-right tabular-nums")}
            />
            <button type="button" aria-label={`Remove row ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} className="inline-flex size-8 items-center justify-center rounded-md text-ghost opacity-0 transition hover:bg-hover hover:text-ink group-hover:opacity-100 max-sm:opacity-100">
              <Trash size={13} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      <Button variant="quiet" size="sm" className="mt-1 self-start" onClick={() => onChange([...rows, { label: `Item ${rows.length + 1}`, value: 0 }])}>
        <Plus size={13} />
        Add row
      </Button>
    </div>
  );
}

function CsvSource({ csv, onChange }: { csv: ChartConfig["csv"]; onChange: (c: NonNullable<ChartConfig["csv"]>) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const read = async (file?: File) => {
    if (!file) return;
    const rows = parseCsv(await file.text());
    if (rows.length < 2) return toast.info("That file has no rows to chart");
    const [headers, ...data] = rows;
    const valueCol = Math.max(1, headers!.findIndex((_, i) => i > 0 && data.some((r) => Number.isFinite(Number(r[i])))));
    onChange({ name: file.name, headers: headers!, data, labelCol: 0, valueCol: Math.min(valueCol, headers!.length - 1) });
    toast.success(`Loaded ${data.length} rows from ${file.name}`);
  };
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          read(e.dataTransfer.files[0]);
        }}
        className="flex flex-col items-center gap-1.5 rounded-xl bg-hover-soft px-4 py-6 text-center transition-colors hover:bg-hover"
      >
        <Upload size={18} className="text-muted" />
        <span className="font-medium">{csv ? `Replace ${csv.name}` : "Upload a CSV"}</span>
        <span className="text-[12px] text-faint">First row is the header. Stays in this tab until there&apos;s a backend.</span>
      </button>
      <input ref={input} type="file" accept=".csv,.tsv,text/csv" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
      {csv && (
        <div className="grid grid-cols-2 gap-2">
          <ColumnPick label="Labels from" headers={csv.headers} value={csv.labelCol} onChange={(labelCol) => onChange({ ...csv, labelCol })} />
          <ColumnPick label="Values from" headers={csv.headers} value={csv.valueCol} onChange={(valueCol) => onChange({ ...csv, valueCol })} />
        </div>
      )}
    </div>
  );
}

function ColumnPick({ label, headers, value, onChange }: { label: string; headers: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="text-[12px] text-muted">{label}</span>
      <Menu>
        <MenuTrigger asChild>
          <Button variant="soft" className="justify-start">
            {headers[value] || `Column ${value + 1}`}
          </Button>
        </MenuTrigger>
        <MenuContent>
          {headers.map((h, i) => (
            <MenuItem key={i} checked={i === value} onSelect={() => onChange(i)}>
              {h || `Column ${i + 1}`}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </span>
  );
}

function SheetSource({ sheet, onChange }: { sheet: ChartConfig["sheet"]; onChange: (s: NonNullable<ChartConfig["sheet"]>) => void }) {
  const [url, setUrl] = useState(sheet?.url ?? "");
  const [range, setRange] = useState(sheet?.range ?? "A1:B20");
  const valid = /docs\.google\.com\/spreadsheets/.test(url);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ink-2">Paste a link to a Google Sheet. The chart refreshes every hour, or when you press Sync.</p>
      <label className="flex flex-col gap-1">
        <span className="text-[12px] text-muted">Sheet link</span>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" className="h-9 rounded-[9px] bg-hover-soft px-3 text-[13px] outline-none focus:bg-hover" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[12px] text-muted">Range (labels, then values)</span>
        <input value={range} onChange={(e) => setRange(e.target.value)} className="h-9 w-32 rounded-[9px] bg-hover-soft px-3 tabular-nums text-[13px] outline-none focus:bg-hover" />
      </label>
      <div className="flex items-center gap-2">
        <Button
          variant="accent"
          disabled={!valid}
          onClick={() => {
            onChange({ url, range, synced: "just now" });
            toast.info("Synced from Google Sheets (sample data until it's connected)");
          }}
        >
          {sheet ? <ArrowCounterClockwise size={14} /> : <BrandLogo brand="googleSheets" size={14} />}
          {sheet ? "Sync now" : "Connect sheet"}
        </Button>
        {sheet && <span className="text-[12px] text-faint">Last synced {sheet.synced}</span>}
      </div>
      <p className="text-[12px] text-faint">Needs Google Drive connected in Settings → Integrations. Squircle only reads the range you pick.</p>
    </div>
  );
}
