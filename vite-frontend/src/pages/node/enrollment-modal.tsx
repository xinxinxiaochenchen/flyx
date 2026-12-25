import type { EnrollmentGrant } from "@/api";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, RefreshCw, Terminal } from "lucide-react";
import toast from "react-hot-toast";

import { issueEnrollment, listEnrollments, revokeEnrollment } from "@/api";
import { useVisiblePolling } from "@/hooks/use-visible-polling";
import { useI18n } from "@/i18n";
import { Button } from "@/shadcn-bridge/heroui/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
} from "@/shadcn-bridge/heroui/modal";
import { copyWithToast } from "@/utils/clipboard";

export function EnrollmentModal({
  open,
  onChange,
}: {
  open: boolean;
  onChange: (open: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const [limit, setLimit] = useState("10");
  const [minutes, setMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [grants, setGrants] = useState<EnrollmentGrant[]>([]);
  const [current, setCurrent] = useState<{ id: string; command: string }>();
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;

    try {
      const res = await listEnrollments();

      if (request !== sequence.current) return;
      if (res.code !== 0 || !res.data) throw new Error(res.msg);
      const items = res.data;

      setGrants(items);
      setCurrent((prev) =>
        items.some((g) => g.id === prev?.id) ? prev : undefined,
      );
      setError("");
    } catch {
      if (request === sequence.current) setError(t("无法刷新接入记录"));
    }
  }, [t]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);
  useVisiblePolling(load, 10000, open);

  const issue = async () => {
    setBusy(true);
    try {
      const res = await issueEnrollment(Number(limit), minutes);

      if (res.code !== 0 || !res.data) {
        toast.error(res.msg || t("生成失败"));

        return;
      }
      setCurrent(res.data);
      await load();
    } catch {
      toast.error(t("网络错误，请重试"));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    setBusy(true);
    try {
      const res = await revokeEnrollment(id);

      if (res.code !== 0) {
        toast.error(res.msg || t("停用失败"));

        return;
      }
      setCurrent((prev) => (prev?.id === id ? undefined : prev));
      await load();
    } catch {
      toast.error(t("网络错误，请重试"));
    } finally {
      setBusy(false);
    }
  };

  const field =
    "mt-1.5 h-10 w-full rounded-xl bg-default-100 px-3 text-base text-foreground";

  return (
    <Modal
      isOpen={open}
      scrollBehavior="inside"
      size="lg"
      onOpenChange={onChange}
    >
      <ModalContent>
        <ModalHeader className="flex items-center gap-2">
          <Terminal className="size-5" />
          {t("一键接入")}
        </ModalHeader>
        <ModalBody className="gap-4 pb-6">
          <p className="text-sm text-default-500">
            {t(
              "在多台 Linux 服务器上以 root 执行同一条命令，自动识别主机名和公网 IPv4 / IPv6。",
            )}
          </p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label>
              {t("最多接入（台）")}
              <input
                className={field}
                max={100}
                min={1}
                type="number"
                value={limit}
                onChange={(event) => setLimit(event.target.value)}
              />
            </label>
            <label>
              {t("接入有效期")}
              <select
                className={field}
                value={minutes}
                onChange={(event) => setMinutes(Number(event.target.value))}
              >
                {[15, 60, 360, 1440].map((m) => (
                  <option key={m} value={m}>
                    {m < 60
                      ? t("{n} 分钟", { n: m })
                      : t("{n} 小时", { n: m / 60 })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Button
            color="primary"
            isDisabled={
              busy || !Number.isInteger(+limit) || +limit < 1 || +limit > 100
            }
            onPress={issue}
          >
            {t("生成接入命令")}
          </Button>
          {current && (
            <div className="space-y-2">
              <pre className="max-h-44 select-all overflow-auto whitespace-pre-wrap break-all rounded-xl bg-zinc-950 p-4 font-mono text-xs leading-5 text-zinc-100">
                {current.command}
              </pre>
              <Button
                className="w-full"
                startContent={<Copy className="size-4" />}
                variant="bordered"
                onPress={() => void copyWithToast(current.command, t("已复制"))}
              >
                {t("复制命令")}
              </Button>
              <p className="text-xs text-default-500">
                {t(
                  "命令包含接入码，请勿公开。刷新或生成新命令后无法再次查看。",
                )}
              </p>
            </div>
          )}
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{t("接入记录")}</h3>
              <Button
                isIconOnly
                aria-label={t("刷新状态")}
                isDisabled={busy}
                size="sm"
                variant="light"
                onPress={load}
              >
                <RefreshCw className="size-4" />
              </Button>
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            {!error && !grants.length && (
              <p className="py-2 text-sm text-default-500">
                {t("暂无有效命令")}
              </p>
            )}
            {grants.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between gap-2 border-b border-divider py-2 text-sm"
              >
                <div>
                  {current?.id === g.id && (
                    <span className="mr-2 text-primary">{t("当前命令")}</span>
                  )}
                  {t("已接入 {used}/{limit} 台", {
                    used: g.used,
                    limit: g.limit,
                  })}
                  <div className="text-xs text-default-500">
                    #{g.id.slice(-6)} ·{" "}
                    {t("{time} 到期", {
                      time: new Date(g.expires).toLocaleString(locale, {
                        month: "numeric",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })}
                  </div>
                </div>
                <Button
                  color="danger"
                  isDisabled={busy}
                  size="sm"
                  variant="light"
                  onPress={() => revoke(g.id)}
                >
                  {t("停用")}
                </Button>
              </div>
            ))}
          </div>
          <p className="text-xs text-default-500">
            {t("停用、到期或面板重启后，命令失效，已接入的服务器不受影响。")}
          </p>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
