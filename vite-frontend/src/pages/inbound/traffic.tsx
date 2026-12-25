import type { InboundApiItem, InboundUsage } from "@/api/types";

import { t } from "@/i18n";
import { Chip } from "@/shadcn-bridge/heroui/chip";
import { formatTraffic, formatTrafficCompact } from "@/utils/traffic";

const periods = ["day", "week", "month", "total"] as const;

export type TrafficPeriod = (typeof periods)[number];
const labels = { day: "今日", week: "本周", month: "本月", total: "累计" };

function usage(item: InboundApiItem, period: TrafficPeriod): InboundUsage {
  return (
    item.traffic?.[period] ??
    (period === "total"
      ? { uploadBytes: item.uploadBytes, downloadBytes: item.downloadBytes }
      : { uploadBytes: 0, downloadBytes: 0 })
  );
}

export function withPeriod(
  item: InboundApiItem,
  period: TrafficPeriod,
): InboundApiItem {
  return { ...item, ...usage(item, period) };
}

export function TrafficSummary({
  items,
  period,
  onChange,
}: {
  items: InboundApiItem[];
  period: TrafficPeriod;
  onChange: (period: TrafficPeriod) => void;
}) {
  const managed = items.filter((i) => !i.external);

  if (!managed.length) return null;
  const unavailable = managed.filter((i) => i.traffic?.meterUnavailable).length;

  return (
    <section aria-label={t("节点流量")} className="space-y-2">
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--lg-border-hairline)] bg-default-100/60 p-1">
        {periods.map((key) => {
          let up = 0,
            down = 0;

          for (const item of managed) {
            const pair = usage(item, key);

            up += pair.uploadBytes;
            down += pair.downloadBytes;
          }

          return (
            <button
              key={key}
              aria-pressed={key === period}
              className={`min-w-0 rounded-xl py-2 text-center transition-colors ${key === period ? "bg-content1 text-primary shadow-sm" : "text-default-600 hover:bg-content1/50"}`}
              title={`↑ ${formatTraffic(up)} · ↓ ${formatTraffic(down)}`}
              type="button"
              onClick={() => onChange(key)}
            >
              <span className="block text-xs">{t(labels[key])}</span>
              <span className="mt-0.5 block text-xs font-semibold tabular-nums sm:text-sm">
                {formatTrafficCompact(up + down)}
              </span>
            </button>
          );
        })}
      </div>
      {unavailable > 0 && (
        <p className="px-1 text-xs text-warning">
          {t("{count} 个节点计数不可用，统计仅含已记录的流量。", {
            count: unavailable,
          })}
        </p>
      )}
    </section>
  );
}

export function QuotaBadge({ item }: { item: InboundApiItem }) {
  const u = item.traffic;

  if (item.external || !u) return null;

  return (
    <>
      {u.meterUnavailable && (
        <Chip color="warning" size="sm" variant="flat">
          {t("计数不可用")}
        </Chip>
      )}
      {u.pending && (
        <Chip color="warning" size="sm" variant="flat">
          {t("等待同步")}
        </Chip>
      )}
      {u.limitBytes > 0 && (
        <Chip
          color={u.overQuota ? "danger" : "primary"}
          size="sm"
          variant="flat"
        >
          {u.overQuota ? t("流量已用完") + " · " : ""}
          {formatTrafficCompact(u.cycleBytes)} /{" "}
          {formatTrafficCompact(u.limitBytes)}
        </Chip>
      )}
    </>
  );
}

export function TrafficDetails({ item }: { item: InboundApiItem }) {
  const u = item.traffic;

  return (
    <section className="space-y-2 text-xs tabular-nums">
      <div className="grid grid-cols-[auto_1fr_1fr_1fr] gap-x-1 gap-y-1 text-right">
        <span className="text-left text-default-500">{t("流量")}</span>
        <span className="text-default-500">↑ {t("上传")}</span>
        <span className="text-default-500">↓ {t("下载")}</span>
        <span className="text-default-500">{t("合计")}</span>
        {periods.map((key) => {
          const pair = usage(item, key);

          return (
            <div key={key} className="contents">
              <span className="text-left">{t(labels[key])}</span>
              <span>{formatTraffic(pair.uploadBytes)}</span>
              <span>{formatTraffic(pair.downloadBytes)}</span>
              <span className="font-medium">
                {formatTraffic(pair.uploadBytes + pair.downloadBytes)}
              </span>
            </div>
          );
        })}
      </div>
      {u && (
        <div className="space-y-1.5 border-t border-divider pt-2">
          <div className="flex justify-between gap-1">
            <span>{t("本周期")}</span>
            <span className={u.overQuota ? "text-danger" : ""}>
              {u.overQuota ? t("流量已用完") + " · " : ""}
              {formatTraffic(u.cycleBytes)} /{" "}
              {u.limitBytes ? formatTraffic(u.limitBytes) : t("不限")}
            </span>
          </div>
          {u.limitBytes > 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-default-200">
              <div
                className={`h-full rounded-full ${u.overQuota ? "bg-danger" : "bg-primary"}`}
                style={{
                  width:
                    Math.min(100, (100 * u.cycleBytes) / u.limitBytes) + "%",
                }}
              />
            </div>
          )}
          {u.nextResetDate && (
            <p className="text-default-500">
              {u.monthlyDay
                ? t("每月 {day} 号重置", { day: u.monthlyDay })
                : t("指定日期")}{" "}
              · {u.nextResetDate} 00:00
            </p>
          )}
          {u.meterUnavailable && (
            <p className="text-warning">
              {t("流量计数不可用，请检查服务器的 nftables。")}
            </p>
          )}
          {u.pending && <p className="text-warning">{t("等待同步")}</p>}
        </div>
      )}
    </section>
  );
}
